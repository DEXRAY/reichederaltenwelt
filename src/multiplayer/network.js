// PeerServer only finds the host. A reliable WebRTC data channel carries the game.
// No participant ever receives the host's private room record.
const Online = (() => {
  'use strict';
  const saveKey = 'reiche-online';
  const hostId = (code) => 'reiche-alte-welt-' + code;
  const code = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
  const secret = () =>
    [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join('');
  function settings() {
    const server = document.querySelector('meta[name=peer-server]')?.content;
    const ice = document.querySelector('meta[name=peer-ice]')?.content;
    const config = structuredClone(window.peerjs.util.defaultConfig);
    if (ice) config.iceServers = JSON.parse(ice);
    else {
      // Also try TURN over TCP in networks that block UDP.
      for (const service of config.iceServers) {
        const urls = [service.urls].flat();
        const tcp = urls
          .filter((url) => url.startsWith('turn:') && !url.includes('?'))
          .map((url) => url + '?transport=tcp');
        if (tcp.length) service.urls = [...urls, ...tcp];
      }
    }
    if (!server) return { secure: true, config };
    const url = new URL(server, location.href);
    const secure = url.protocol === 'https:';
    return {
      host: url.hostname,
      port: Number(url.port || (secure ? 443 : 80)),
      path: url.pathname,
      secure,
      config,
    };
  }
  function stored() {
    try {
      return JSON.parse(localStorage.getItem(saveKey));
    } catch {
      return null;
    }
  }

  // Tabs sharing a browser profile can use the same handshake without a signalling server.
  // Each pair gets a private channel. Messages go through exactly the same host checks.
  function tabLink(id) {
    const channel = new BroadcastChannel('reiche-link-' + id);
    const listeners = {};
    const link = {
      local: true,
      open: true,
      on(event, handler) {
        listeners[event] = handler;
      },
      send(raw) {
        channel.postMessage(raw);
      },
      close() {
        if (!link.open) return;
        link.open = false;
        channel.postMessage(null);
        channel.close();
        listeners.close?.();
      },
    };
    channel.onmessage = ({ data }) => (data === null ? link.close() : listeners.data?.(data));
    queueMicrotask(() => listeners.open?.());
    return link;
  }
  function parse(raw, max) {
    if (typeof raw !== 'string' || raw.length > max) throw new Error('Ungültige Nachricht.');
    // Game identifiers are used in SVG and HTML attributes. Disallow markup on the wire.
    return JSON.parse(raw, (key, value) => {
      if (/[<>"]/.test(key) || (typeof value === 'string' && /[<>"]/.test(value)))
        throw new Error('Ungültige Zeichen in der Nachricht.');
      return value;
    });
  }
  class Session {
    static latest() {
      try {
        const recent = stored();
        const tab = JSON.parse(sessionStorage.getItem(saveKey));
        const sameHost = tab?.room && tab.room.session === recent?.room?.session;
        const data = sameHost && tab.room.revision <= recent.room.revision ? recent : tab || recent;
        if (!data) return;
        Room.checkVersion(data.version);
        if (data.room) {
          Room.checkVersion(data.room.version);
          if (data.room.game) World.restore(data.room.game);
        }
        return data;
      } catch (e) {
        if (e.message.includes('Spielversion')) return { outdated: true };
      }
    }
    constructor({ resume, join, target, map }, onState, onStatus) {
      this.data = resume || {
        version: World.version,
        code: join || code(),
        token: join ? secret() : null,
        view: {},
      };
      this.host = !this.data.token;
      if (this.host && !resume) this.data.room = Room.create(this.data.code, secret(), target, map);
      this.fresh = !resume;
      this.tabs = typeof BroadcastChannel === 'function' && location.origin !== 'null';
      this.links = new Map();
      this.onState = onState;
      this.onStatus = onStatus;
      this.attempt = 0;
      this.stopped = false;
      this.wake = () => {
        if (this.stopped || document.hidden) return;
        if (this.uplink?.local) this.tick();
        else if (!this.peer || this.peer.destroyed || this.peer.disconnected) this.connect();
        else if (!this.host && !this.uplink) this.dial();
        else this.tick();
      };
      this.hide = () => this.close();
      window.addEventListener('pagehide', this.hide);
      window.addEventListener('online', this.wake);
      document.addEventListener('visibilitychange', this.wake);
      this.timer = setInterval(() => this.tick(), 5000);
    }
    save() {
      try {
        const json = JSON.stringify(this.data);
        // A second player in this browser must not overwrite the host's only save.
        if (this.host || stored()?.room?.session !== this.data.session) localStorage.setItem(saveKey, json);
        sessionStorage.setItem(saveKey, json);
      } catch {
        this.storageWarning = true;
      }
    }
    status(text) {
      this.statusText = text;
      this.onStatus();
    }
    close() {
      this.stopped = true;
      this.team?.stop();
      clearTimeout(this.computerTimer);
      clearTimeout(this.retryTimer);
      clearTimeout(this.deadline);
      clearInterval(this.timer);
      window.removeEventListener('pagehide', this.hide);
      window.removeEventListener('online', this.wake);
      document.removeEventListener('visibilitychange', this.wake);
      this.tabListener?.close();
      for (const conn of this.links.values()) conn.close();
      this.uplink?.close();
      this.peer?.destroy();
      this.releaseLock?.();
    }
    fail(text) {
      this.close();
      this.status(text);
    }
    start() {
      if (!this.host || !navigator.locks) return this.connect();
      navigator.locks.request('reiche-host-' + this.data.room.session, { ifAvailable: true }, (lock) => {
        if (this.stopped) return;
        if (!lock) return this.fail('Diese Partie ist bereits in einem anderen Tab geöffnet.');
        return new Promise((release) => {
          this.releaseLock = release;
          const saved = stored()?.room;
          if (saved?.session === this.data.room.session && saved.revision > this.data.room.revision)
            this.data.room = saved;
          this.connect();
        });
      });
    }
    listenForTabs() {
      if (!this.tabs || this.tabListener) return;
      this.tabListener = new BroadcastChannel('reiche-room-' + this.data.room.session);
      this.tabListener.onmessage = ({ data }) => {
        if (!this.stopped && typeof data === 'string' && /^[a-f0-9]{32}$/.test(data))
          this.watch(tabLink(data));
      };
    }
    joinTab() {
      const room = stored()?.room;
      if (!room || room.code !== this.data.code || (this.data.session && this.data.session !== room.session))
        return false;
      const listener = new BroadcastChannel('reiche-room-' + room.session);
      const id = secret();
      this.uplink = tabLink(id);
      this.watch(this.uplink);
      listener.postMessage(id);
      listener.close();
      return true;
    }
    retry(text, offline = false) {
      if (this.stopped || this.retryTimer) return;
      if (offline && this.host && this.tabs && !this.state) {
        this.fresh = false;
        this.publish();
      }
      if (offline && this.host && this.tabs) text += ' Beitritt im selben Browser möglich.';
      this.status(text + ' Neuer Versuch läuft …');
      const delay = Math.min(10000, 800 * 2 ** Math.min(this.attempt++, 4));
      this.retryTimer = setTimeout(() => this.connect(), delay);
    }
    connect() {
      if (this.stopped) return;
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
      if (!this.host && this.tabs && (this.uplink?.local || (!this.uplink && this.joinTab()))) return;
      if (!window.Peer || !window.RTCPeerConnection) {
        this.fail('Dieser Browser unterstützt keine WebRTC-Verbindung.');
        return;
      }
      if (this.peer?.open) {
        if (!this.host && !this.uplink) this.dial();
        return;
      }
      clearTimeout(this.deadline);
      this.deadline = setTimeout(() => {
        if (!this.peer?.open) {
          this.peer?.destroy();
          this.retry('Verbindungsdienst nicht erreichbar.', true);
        }
      }, 15000);
      // A lost signalling socket need not interrupt already connected players.
      if (this.peer?.disconnected && !this.peer.destroyed) {
        this.peer.reconnect();
        return;
      }
      const peer = (this.peer = new Peer(
        this.host ? hostId(this.data.code) : 'spieler-' + secret(),
        settings(),
      ));
      peer.on('open', () => {
        if (peer !== this.peer || this.stopped) return;
        clearTimeout(this.deadline);
        if (this.host) {
          this.fresh = false;
          this.attempt = 0;
          this.statusText = '';
          this.publish();
        } else if (!this.uplink) this.dial();
        else if (this.uplink.authenticated) this.status('');
      });
      peer.on('connection', (conn) => {
        if (!this.host || this.stopped || peer !== this.peer) return conn.close();
        this.watch(conn);
      });
      peer.on('error', (error) => {
        if (peer !== this.peer || this.stopped) return;
        if (error.type === 'unavailable-id' && this.host && this.fresh) {
          this.data.code = this.data.room.code = code();
          this.retry('Code belegt.');
        } else if (error.type === 'peer-unavailable' && !this.host) {
          this.drop(this.uplink);
        } else if (error.type === 'unavailable-id') {
          this.retry('Der Raum ist noch bei einem Host registriert.');
        } else if (!peer.open) this.retry('Verbindungsdienst nicht erreichbar.', true);
      });
      peer.on('disconnected', () => {
        if (peer === this.peer) this.retry('Verbindung zum Vermittlungsdienst unterbrochen.', true);
      });
    }
    dial() {
      if (!this.peer?.open || this.stopped) return;
      this.uplink = this.peer.connect(hostId(this.data.code), { reliable: true });
      if (this.uplink) this.watch(this.uplink);
      else this.retry('Host nicht erreichbar.');
    }
    watch(conn) {
      conn.lastSeen = Date.now();
      const timeout = setTimeout(
        () => {
          if (!conn.authenticated) this.drop(conn);
        },
        conn.local ? 3000 : 18000,
      );
      conn.on('open', () => {
        if (this.host)
          this.send(conn, { type: 'hello', session: this.data.room.session, version: World.version });
      });
      conn.on('close', () => {
        clearTimeout(timeout);
        this.drop(conn);
      });
      conn.on('error', () => this.drop(conn));
      conn.on('data', (raw) => {
        if (this.stopped || conn.retired || (!this.host && this.uplink !== conn)) return;
        conn.lastSeen = Date.now();
        if (raw === 'ping') {
          try {
            conn.send('pong');
          } catch {
            this.drop(conn);
          }
          return;
        }
        if (raw === 'pong') return;
        try {
          // Snapshots include the complete turn log and grow with every round.
          const packet = parse(raw, this.host ? 8192 : 4000000);
          if (this.host) this.receiveHost(conn, packet);
          else this.receiveGuest(conn, packet);
        } catch (error) {
          if (!this.host) return this.fail(error.message);
          this.send(conn, { type: 'reject', message: error.message });
          setTimeout(() => this.drop(conn), 400);
        }
      });
    }
    send(conn, packet) {
      if (!conn?.open) return;
      // Use PeerJS's chunked binary transport even for JSON (a board exceeds 16 KiB).
      try {
        conn.send(JSON.stringify(packet));
      } catch {
        this.drop(conn);
      }
    }
    drop(conn) {
      if (this.stopped || !conn || conn.retired) return;
      conn.retired = true;
      conn.close();
      if (this.host) {
        if (this.links.get(conn.seatKey) === conn) {
          this.links.delete(conn.seatKey);
          this.publish();
        }
      } else if (this.uplink === conn) {
        this.uplink = null;
        this.retry(this.fresh ? 'Raum nicht gefunden. Prüfe den Code.' : 'Host nicht erreichbar.');
      }
    }
    tick() {
      const now = Date.now();
      for (const conn of this.host ? this.links.values() : [this.uplink]) {
        if (!conn) continue;
        if (now - conn.lastSeen > 35000) this.drop(conn);
        else if (conn.open) {
          try {
            conn.send('ping');
          } catch {
            this.drop(conn);
          }
        }
      }
      if (!this.host && this.data.pending && this.uplink?.authenticated)
        this.send(this.uplink, this.data.pending);
    }
    receiveHost(conn, packet) {
      const room = this.data.room;
      if (!conn.authenticated) {
        if (packet.type !== 'join') throw new Error('Zuerst dem Raum beitreten.');
        Room.join(room, packet);
        conn.seatKey = packet.token;
        conn.authenticated = true;
        const old = this.links.get(packet.token);
        this.links.set(packet.token, conn);
        if (old) {
          this.send(old, { type: 'reject', message: 'Der Platz ist jetzt in einem anderen Tab geöffnet.' });
          setTimeout(() => this.drop(old), 400);
        }
      } else {
        if (this.links.get(conn.seatKey) !== conn) return;
        if (!Room.dispatch(room, conn.seatKey, packet, this.links)) {
          this.sync(conn);
          return;
        }
      }
      this.publish();
    }
    sync(conn) {
      this.send(conn, { type: 'state', state: Room.snapshot(this.data.room, conn.seatKey, this.links) });
    }
    publish(localRequest = null) {
      const room = this.data.room;
      this.listenForTabs();
      this.save();
      for (const conn of this.links.values()) this.sync(conn);
      this.update(structuredClone(Room.snapshot(room, null, this.links)), localRequest);
      this.scheduleComputer();
    }
    scheduleComputer() {
      if (!this.host || this.stopped || this.thinking) return;
      const room = this.data.room;
      if (!Room.nextComputer(room)) return;
      const waiting = room.game.players.every((p) => p.computer || p.done);
      if (this.computerTimer && (!waiting || this.computersAccelerated)) return;
      this.computersAccelerated = waiting;
      clearTimeout(this.computerTimer);
      this.computerTimer = setTimeout(
        () => {
          this.computerTimer = null;
          if (!this.stopped) this.playComputer(room);
        },
        waiting ? 180 : 1600,
      );
    }
    // Everyone else can act while an extreme computer looks ahead. Then it has to think again.
    async playComputer(room) {
      let cmd;
      if (Room.nextComputer(room)?.computer === 'extreme' && !room.game.setup) {
        const { revision } = room;
        this.thinking = true;
        cmd = await (this.team ??= ComputerTeam.browser()).choose(Room.computerView(room));
        this.thinking = false;
        if (this.stopped) return;
        if (room.revision !== revision) return this.scheduleComputer();
      }
      if (Room.playComputer(room, Math.random, cmd)) this.publish();
    }
    receiveGuest(conn, packet) {
      if (packet.type === 'reject') return this.fail(packet.message);
      if (packet.type === 'hello') {
        if (conn.authenticated || !/^[a-f0-9]{32}$/.test(packet.session))
          throw new Error('Ungültiger Spielraum.');
        Room.checkVersion(packet.version);
        if (this.data.session && this.data.session !== packet.session)
          return this.fail('Der Code gehört jetzt zu einer anderen Partie.');
        this.data.session = packet.session;
        this.send(conn, {
          type: 'join',
          version: World.version,
          session: packet.session,
          token: this.data.token,
        });
        return;
      }
      const state = packet.state;
      if (
        packet.type !== 'state' ||
        !this.data.session ||
        state.session !== this.data.session ||
        state.code !== this.data.code
      )
        throw new Error('Falscher Spielraum.');
      Room.checkVersion(state.version);
      Room.checkMap(state.map);
      if (state.game) World.restore(state.game);
      if (this.state && state.revision < this.state.revision) {
        if (!conn.authenticated) this.fail('Der Host hat einen älteren Spielstand geladen.');
        return;
      }
      const firstState = !conn.authenticated;
      conn.authenticated = true;
      this.statusText = '';
      this.fresh = false;
      this.attempt = 0;
      this.update(state);
      // Reconcile the receipt first, then retry a missing request only on reconnect or heartbeat.
      if (firstState && this.data.pending) this.send(conn, this.data.pending);
    }
    update(state, pending = this.data.pending) {
      const result = pending && state.receipt.seq >= pending.seq ? state.receipt : null;
      if (result) this.data.pending = null;
      this.state = state;
      if (!this.host) this.save();
      this.onState(state, result);
    }
    request(action) {
      if (!this.state || this.stopped || this.data.pending || (!this.host && !this.uplink?.authenticated))
        return false;
      const req = {
        ...action,
        version: World.version,
        session: this.state.session,
        seq: this.state.receipt.seq + 1,
        round: this.state.game?.round,
      };
      if (this.host) {
        Room.dispatch(this.data.room, null, req, this.links);
        this.publish(req);
      } else {
        this.data.pending = req;
        this.save();
        this.send(this.uplink, req);
        this.onStatus();
      }
      return true;
    }
  }
  return Session;
})();
