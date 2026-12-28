import { useState } from 'react';
import { PROCESSED_ASSETS } from '../data/soundbreak';

export type SpriteCharacter = 'sonic' | 'shadow';
export type SonicMode = 'idle' | 'run' | 'spin';
export type ShadowMode = 'idle' | 'run' | 'dash';

interface CharacterSpriteProps {
  character: SpriteCharacter;
  mode: 'idle' | 'run' | 'spin' | 'dash';
  facing?: 'right' | 'left';
  scale?: number;
  interactive?: boolean;
  onHop?: () => void;
  className?: string;
  label?: string;
}

/**
 * Crisp 16-bit pixel-art animated Sonic & Shadow sprites sliced cleanly
 * from the supplied Sonic Advance 3 & Sonic Battle sprite sheets.
 * Automatically aligns native sprite facing directions:
 *  - Sonic native art faces LEFT
 *  - Shadow native art faces RIGHT
 */
export function CharacterSprite({
  character,
  mode,
  facing = 'right',
  scale = 1,
  interactive = false,
  onHop,
  className = '',
  label,
}: CharacterSpriteProps) {
  const [hopping, setHopping] = useState(false);

  const isSonic = character === 'sonic';

  const sheetUrl = isSonic
    ? mode === 'run'
      ? PROCESSED_ASSETS.sonicRun
      : mode === 'spin'
        ? PROCESSED_ASSETS.sonicSpin
        : PROCESSED_ASSETS.sonicIdle
    : mode === 'run'
      ? PROCESSED_ASSETS.shadowRun
      : mode === 'dash'
        ? PROCESSED_ASSETS.shadowDash
        : PROCESSED_ASSETS.shadowIdle;

  const animClass = isSonic
    ? mode === 'run'
      ? 'anim-sonic-run'
      : mode === 'spin'
        ? 'anim-sonic-spin'
        : 'anim-sonic-idle'
    : mode === 'run'
      ? 'anim-shadow-run'
      : mode === 'dash'
        ? 'anim-shadow-dash'
        : 'anim-shadow-idle';

  const width = isSonic ? 44 : mode === 'run' ? 52 : 48;
  const height = isSonic ? 42 : 44;

  // Flip logic so requested `facing` always matches visual direction
  const shouldFlip = isSonic ? facing === 'right' : facing === 'left';

  const handleClick = () => {
    if (!interactive) return;
    setHopping(true);
    onHop?.();
    window.setTimeout(() => setHopping(false), 420);
  };

  const inner = (
    <span
      className={hopping ? 'anim-sprite-hop inline-flex' : 'inline-flex'}
    >
      <span
        role="img"
        aria-label={label ?? `${isSonic ? 'Sonic' : 'Shadow'} animated sprite`}
        className={`inline-block pixel-art bg-no-repeat ${animClass}`}
        style={{
          width: `${width}px`,
          height: `${height}px`,
          backgroundImage: `url(${sheetUrl})`,
          transform: `${shouldFlip ? 'scaleX(-1) ' : ''}scale(${scale})`,
          transformOrigin: 'center bottom',
        }}
      />
    </span>
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={label ?? `${isSonic ? 'Sonic' : 'Shadow'} animated sprite`}
        className={`inline-flex items-end justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0052CC] rounded-md ${className}`}
      >
        {inner}
      </button>
    );
  }

  return <span className={`inline-flex items-end justify-center ${className}`}>{inner}</span>;
}
