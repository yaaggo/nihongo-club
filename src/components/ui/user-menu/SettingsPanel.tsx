'use client';

import { useSyncExternalStore } from 'react';
import { Check, Flag, Keyboard, Mars, Play, Settings, TrendingUp, Venus, Volume1, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react';
import { getSfxSettings, playSfx, setSfxSettings, subscribeSfx, type SfxName } from '@/lib/audio/sfx';
import { playJapaneseText } from '@/lib/audio/speech';
import { ARCHIVE_VOICES, audioArchiveBase } from '@/lib/audio/audio-file';
import { getVoiceSettings, setVoiceSettings, subscribeVoice, VOICE_DEFAULTS } from '@/lib/audio/voice-settings';
import { getKanaKeyboardEnabled, setKanaKeyboardEnabled, subscribeKanaKeyboard } from '@/lib/exercises/kana-keyboard-settings';
import { JellySlider } from './JellySlider';

const SERVER_SFX = { enabled: true, volume: 0.6 };
const VOICE_SAMPLE = 'こんにちは';
const SFX_TESTS: readonly (readonly [SfxName, string, LucideIcon])[] = [
  ['correct', 'Acerto', Check],
  ['wrong', 'Erro', X],
  ['complete', 'Conclusão', Flag],
  ['rankup', 'Subida de elo', TrendingUp],
];
const VOICE_ICON: Record<string, LucideIcon> = { feminina: Venus, masculina: Mars };

function VolumeIcon({ on, volume }: { on: boolean; volume: number }) {
  const Icon = !on || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return <Icon size={16}/>;
}

/**
 * Configurações deste aparelho, abertas pelo menu da foto de perfil: efeitos sonoros, voz japonesa e teclado de kana.
 * Tudo salva na hora. Cada bloco marcado com `data-um-srow` entra em cascata quando a janela abre (ver UserMenu).
 */
export function SettingsPanel() {
  const sfx = useSyncExternalStore(subscribeSfx, getSfxSettings, () => SERVER_SFX);
  const voice = useSyncExternalStore(subscribeVoice, getVoiceSettings, () => VOICE_DEFAULTS);
  const kana = useSyncExternalStore(subscribeKanaKeyboard, getKanaKeyboardEnabled, () => true);
  const archive = audioArchiveBase();
  const voiceIndex = Math.max(0, ARCHIVE_VOICES.findIndex((option) => option.id === voice.voice));

  return <div className="ums">
    <div className="ums-head" data-um-srow>
      <Settings size={15}/>
      <h2 id="user-settings-title">Configurações</h2>
    </div>

    <section className="ums-group" data-um-srow aria-label="Efeitos sonoros">
      <div className="ums-line">
        <span className="ums-label">Efeitos sonoros</span>
        <div className="ums-chips">
          {SFX_TESTS.map(([name, label, Icon]) => <button key={name} type="button" className="ums-chip" title={label} aria-label={`Ouvir: ${label}`}
            onClick={() => playSfx(name, { force: true })}><Icon size={13}/></button>)}
        </div>
      </div>
      <div className="ums-ctl">
        <button type="button" role="switch" aria-checked={sfx.enabled} aria-label="Efeitos sonoros nos exercícios e duelos" title={sfx.enabled ? 'Silenciar' : 'Ligar'}
          className="ums-mute" onClick={() => { setSfxSettings({ enabled: !sfx.enabled }); if (!sfx.enabled) playSfx('correct', { force: true }); }}>
          <VolumeIcon on={sfx.enabled} volume={sfx.volume}/>
        </button>
        <JellySlider label="Volume dos efeitos sonoros" value={Math.round(sfx.volume * 100)} disabled={!sfx.enabled}
          onChange={(value) => setSfxSettings({ volume: value / 100 })} onCommit={() => playSfx('correct')}/>
      </div>
    </section>

    <section className="ums-group" data-um-srow aria-label="Voz japonesa">
      <div className="ums-line">
        <span className="ums-label">Voz japonesa</span>
        <div className="ums-chips">
          {archive && <div className="ums-seg" role="radiogroup" aria-label="Voz" data-off={!voice.enabled || undefined}
            style={{ '--ums-seg-i': voiceIndex } as React.CSSProperties}>
            <i className="ums-seg-pill" aria-hidden="true"/>
            {ARCHIVE_VOICES.map((option) => {
              const Icon = VOICE_ICON[option.id] ?? Venus;
              return <button key={option.id} type="button" role="radio" aria-checked={voice.voice === option.id} aria-label={`Voz ${option.label.toLowerCase()}`}
                title={option.label} disabled={!voice.enabled}
                onClick={() => { setVoiceSettings({ voice: option.id }); playJapaneseText(VOICE_SAMPLE); }}><Icon size={14}/></button>;
            })}
          </div>}
          <button type="button" className="ums-chip" title="Ouvir" aria-label="Ouvir a voz" disabled={!voice.enabled}
            onClick={() => playJapaneseText(VOICE_SAMPLE)}><Play size={12}/></button>
        </div>
      </div>
      <div className="ums-ctl">
        <button type="button" role="switch" aria-checked={voice.enabled} aria-label="Voz que pronuncia o japonês" title={voice.enabled ? 'Silenciar' : 'Ligar'}
          className="ums-mute" onClick={() => { setVoiceSettings({ enabled: !voice.enabled }); if (!voice.enabled) playJapaneseText(VOICE_SAMPLE); }}>
          <VolumeIcon on={voice.enabled} volume={voice.volume}/>
        </button>
        <JellySlider label="Volume da voz japonesa" value={Math.round(voice.volume * 100)} disabled={!voice.enabled}
          onChange={(value) => setVoiceSettings({ volume: value / 100 })} onCommit={() => playJapaneseText(VOICE_SAMPLE)}/>
      </div>
    </section>

    <button type="button" role="switch" aria-checked={kana} aria-label="Usar o teclado de kana nas questões de montar" className="ums-toggle" data-um-srow
      onClick={() => setKanaKeyboardEnabled(!kana)}>
      <Keyboard size={16}/>
      <span className="ums-toggle-text">Teclado de kana<small>{kana ? 'Nas questões de montar' : 'Desligado: grade com todas as peças'}</small></span>
      <i className="ums-switch" aria-hidden="true"/>
    </button>

    <p className="ums-hint" data-um-srow>Valem só para este aparelho.</p>
  </div>;
}
