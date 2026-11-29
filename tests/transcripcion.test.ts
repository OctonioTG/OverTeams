import { afterEach, describe, expect, it } from 'vitest';
import { transcribirAudio, transcripcionDisponible, tipoParaGemini } from '@/core/si/transcripcion';
import type { IncomingEvent } from '@/core/types';

const base: IncomingEvent = { id: 'e', channel: 'whatsapp', senderIdentity: '', workspaceId: 'ws-roble', kind: 'mensaje', receivedAt: new Date() };

afterEach(() => {
  delete process.env.GEMINI_API_KEY;
});

describe('transcripción de audios', () => {
  it('usa el texto de ejemplo cuando el audio lo trae (no llama a la red)', async () => {
    const ev = { ...base, audioUrl: 'demo://audio', meta: { transcripcionDemo: 'ya lijé la alacena' } };
    expect(await transcribirAudio(ev)).toBe('ya lijé la alacena');
  });

  it('sin audio no transcribe', async () => {
    expect(await transcribirAudio(base)).toBeUndefined();
  });

  it('sin GEMINI_API_KEY no intenta transcribir un audio real', async () => {
    const ev = { ...base, audioUrl: 'https://ejemplo/nota.ogg' };
    expect(transcripcionDisponible()).toBe(false);
    expect(await transcribirAudio(ev)).toBeUndefined();
  });

  it('normaliza los tipos de audio a los que acepta Gemini', () => {
    expect(tipoParaGemini('audio/ogg; codecs=opus')).toBe('audio/ogg');
    expect(tipoParaGemini('audio/mpeg')).toBe('audio/mp3');
    expect(tipoParaGemini('audio/x-wav')).toBe('audio/wav');
    expect(tipoParaGemini('application/octet-stream')).toBe('audio/ogg');
  });
});
