import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import type { Input } from "./emulator.ts";
type Participant = {
  id: string;
  hosting: boolean;
  autoHostCandidate: boolean;
  since: number;
};
type Signal = {
  from: string;
  to: string;
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};
type Peer = { connection: RTCPeerConnection; pending: RTCIceCandidateInit[] };
type RoomEvents = {
  presence: (hostId: string | undefined, count: number) => void;
  video: (stream: MediaStream) => void;
  input: (input: Input) => void;
  requestFrame: () => void;
  error: (error: Error) => void;
};
export class XpRoom {
  readonly id = crypto.randomUUID();
  hostId: string | undefined;
  private channel: RealtimeChannel;
  private peers = new Map<string, Peer>();
  private participants: Participant[] = [];
  private stream: MediaStream | undefined;
  private hosting = false;
  private autoHostCandidate = true;
  private since = Date.now();
  private closing = false;
  private supabase: SupabaseClient;
  private events: RoomEvents;
  constructor(supabase: SupabaseClient, room: string, events: RoomEvents) {
    this.supabase = supabase;
    this.events = events;
    this.channel = supabase.channel(`xp:${room}`, {
      config: { presence: { key: this.id }, broadcast: { ack: true } },
    });
  }
  async connect() {
    this.channel
      .on("presence", { event: "sync" }, () => this.syncPresence())
      .on("broadcast", { event: "signal" }, ({ payload }) => {
        const signal = payload as Signal;
        if (signal.to === this.id && signal.from !== this.id)
          void this.receiveSignal(signal).catch((e) => this.events.error(e));
      })
      .on("broadcast", { event: "input" }, ({ payload }) => {
        if (
          this.hostId === this.id &&
          this.participants.some((p) => p.id === payload.from)
        )
          this.events.input(payload.input as Input);
      });
    await new Promise<void>((resolve, reject) =>
      this.channel.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          const error = new Error(
            `Shared session connection failed: ${status}`,
          );
          this.events.error(error);
          reject(error);
        } else if (status === "CLOSED" && !this.closing)
          this.events.error(new Error("Room connection closed"));
      }),
    );
    await this.publishPresence();
  }
  async requestHosting() {
    if (this.hostId && this.hostId !== this.id)
      throw new Error("Another browser is already hosting this room");
    this.hosting = true;
    this.autoHostCandidate = false;
    this.hostId = this.id;
    await this.publishPresence();
  }
  async releaseHosting() {
    this.hosting = false;
    this.autoHostCandidate = false;
    this.stream = undefined;
    this.closePeers();
    await this.publishPresence();
  }
  setStream(stream: MediaStream) {
    this.stream = stream;
    for (const participant of this.participants)
      if (participant.id !== this.id)
        void this.offerTo(participant.id).catch((e) => this.events.error(e));
  }
  async sendInput(input: Input) {
    if (!this.hostId) throw new Error("This room has no running host");
    if (this.hostId === this.id) this.events.input(input);
    else {
      const result = await this.channel.send({
        type: "broadcast",
        event: "input",
        payload: { from: this.id, input },
      });
      if (result !== "ok") throw new Error(`Input delivery failed: ${result}`);
    }
  }
  async disconnect() {
    this.closing = true;
    this.closePeers();
    await this.supabase.removeChannel(this.channel);
  }
  private async publishPresence() {
    const status = await this.channel.track({
      id: this.id,
      hosting: this.hosting,
      autoHostCandidate: this.autoHostCandidate,
      since: this.since,
    });
    if (status !== "ok") throw new Error(`Presence update failed: ${status}`);
  }
  private syncPresence() {
    this.participants = Object.values(this.channel.presenceState())
      .flat()
      .map((p) => p as unknown as Participant);
    const hosts = this.participants.filter((p) => p.hosting);
    const nextHost = (
      hosts.length
        ? hosts
        : this.participants.filter((p) => p.autoHostCandidate)
    ).sort((a, b) => a.since - b.since || a.id.localeCompare(b.id))[0]?.id;
    if (
      nextHost &&
      nextHost !== this.id &&
      (this.autoHostCandidate || this.hosting)
    ) {
      this.autoHostCandidate = false;
      this.hosting = false;
      if (this.participants.some((p) => p.id === this.id))
        void this.publishPresence().catch((error) => this.events.error(error));
    }
    if (this.hostId !== nextHost) {
      this.closePeers();
      this.hostId = nextHost;
    }
    for (const [id, peer] of this.peers)
      if (!this.participants.some((p) => p.id === id)) {
        peer.connection.close();
        this.peers.delete(id);
      }
    this.events.presence(this.hostId, this.participants.length);
    if (this.hostId === this.id && this.stream)
      for (const p of this.participants)
        if (p.id !== this.id)
          void this.offerTo(p.id).catch((e) => this.events.error(e));
  }
  private closePeers() {
    for (const peer of this.peers.values()) peer.connection.close();
    this.peers.clear();
  }
  private async signal(to: string, message: Omit<Signal, "from" | "to">) {
    const result = await this.channel.send({
      type: "broadcast",
      event: "signal",
      payload: { from: this.id, to, ...message },
    });
    if (result !== "ok") throw new Error(`Video signaling failed: ${result}`);
  }
  private peerFor(id: string) {
    let peer = this.peers.get(id);
    if (peer) return peer;
    const connection = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    peer = { connection, pending: [] };
    this.peers.set(id, peer);
    connection.onicecandidate = (event) => {
      if (event.candidate)
        void this.signal(id, { candidate: event.candidate.toJSON() }).catch(
          (e) => this.events.error(e),
        );
    };
    connection.ontrack = (event) => {
      if (id === this.hostId) this.events.video(event.streams[0]!);
    };
    connection.onconnectionstatechange = () => {
      if (
        connection.connectionState === "connected" &&
        this.hostId === this.id
      ) {
        for (const track of this.stream!.getVideoTracks())
          (track as CanvasCaptureMediaStreamTrack).requestFrame();
        this.events.requestFrame();
      }
      if (connection.connectionState === "failed")
        this.events.error(
          new Error(
            "Video connection failed. This network may require a TURN relay, which is not configured.",
          ),
        );
    };
    return peer;
  }
  private async offerTo(id: string) {
    if (this.peers.has(id) || !this.stream || this.hostId !== this.id) return;
    const peer = this.peerFor(id);
    for (const track of this.stream.getTracks()) {
      const sender = peer.connection.addTrack(track, this.stream);
      const parameters = sender.getParameters();
      // Keep desktop text readable when the encoder needs to reduce quality.
      parameters.degradationPreference = "maintain-resolution";
      await sender.setParameters(parameters);
    }
    await peer.connection.setLocalDescription(
      await peer.connection.createOffer(),
    );
    await this.signal(id, {
      description: peer.connection.localDescription!.toJSON(),
    });
  }
  private async receiveSignal(signal: Signal) {
    if (!this.participants.some((p) => p.id === signal.from)) return;
    if (this.hostId !== this.id && signal.from !== this.hostId) return;
    const peer = this.peerFor(signal.from);
    if (signal.description) {
      await peer.connection.setRemoteDescription(signal.description);
      for (const candidate of peer.pending.splice(0))
        await peer.connection.addIceCandidate(candidate);
      if (signal.description.type === "offer") {
        await peer.connection.setLocalDescription(
          await peer.connection.createAnswer(),
        );
        await this.signal(signal.from, {
          description: peer.connection.localDescription!.toJSON(),
        });
      }
    } else if (signal.candidate) {
      if (peer.connection.remoteDescription)
        await peer.connection.addIceCandidate(signal.candidate);
      else peer.pending.push(signal.candidate);
    }
  }
}
