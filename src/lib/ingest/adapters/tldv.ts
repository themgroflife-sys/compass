// tl;dv の Webhook ペイロード → 共通の正規化フォーマットに変換するアダプタ。
// TranscriptReady はペイロードに文字起こしを含む想定だが、含まれない場合は
// meetingId から REST API(x-api-key)で取得するフォールバックを持つ。
// ※ tl;dv API は v1alpha1 で仕様揺れがあるため、フィールド名は寛容に拾う。

export interface TranscriptSegment {
  speaker: string | null;
  text: string;
  start: number | null;
  end: number | null;
}

export interface NormalizedTranscript {
  source: "tldv";
  externalId: string;
  title: string | null;
  occurredAt: string | null; // ISO8601
  organizerEmail: string | null;
  transcriptText: string;
  segments: TranscriptSegment[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pick(obj: any, ...paths: string[]): any {
  for (const path of paths) {
    const v = path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toSegments(raw: any): TranscriptSegment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((s: any): TranscriptSegment => ({
      speaker: pick(s, "speaker", "speakerName", "speaker_name", "participant.name") ?? null,
      text: String(pick(s, "text", "content", "transcript") ?? "").trim(),
      start: Number(pick(s, "startTime", "start_time", "start")) || null,
      end: Number(pick(s, "endTime", "end_time", "end")) || null,
    }))
    .filter((s) => s.text.length > 0);
}

const TLDV_BASE = process.env.TLDV_API_BASE ?? "https://pasta.tldv.io/v1alpha1";

async function fetchTranscriptFromApi(meetingId: string): Promise<TranscriptSegment[]> {
  const key = process.env.TLDV_API_KEY;
  if (!key) return [];
  const res = await fetch(`${TLDV_BASE}/meetings/${meetingId}/transcript`, {
    headers: { "x-api-key": key },
  });
  if (!res.ok) throw new Error(`tl;dv transcript fetch failed: HTTP ${res.status}`);
  const json = await res.json();
  return toSegments(pick(json, "data", "segments", "transcript.data", "transcript"));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function normalizeTldvWebhook(payload: any): Promise<NormalizedTranscript> {
  const data = payload?.data ?? payload ?? {};
  const externalId = String(
    pick(data, "meetingId", "id", "meeting.id") ?? pick(payload, "id") ?? "",
  );
  if (!externalId) throw new Error("tl;dv payload に meetingId が見つかりません");

  const title = pick(data, "name", "title", "meeting.name") ?? null;
  const occurredAt =
    pick(data, "happenedAt", "startTime", "meeting.happenedAt") ?? pick(payload, "executedAt") ?? null;
  const organizerEmail =
    pick(data, "organizer.email", "host.email", "organizerEmail", "owner.email") ?? null;

  let segments = toSegments(pick(data, "transcript.data", "transcript.segments", "segments", "data"));
  if (segments.length === 0) {
    segments = await fetchTranscriptFromApi(externalId); // API フォールバック(要 TLDV_API_KEY)
  }

  const transcriptText = segments.map((s) => `${s.speaker ?? "話者"}: ${s.text}`).join("\n");

  return { source: "tldv", externalId, title, occurredAt, organizerEmail, transcriptText, segments };
}
