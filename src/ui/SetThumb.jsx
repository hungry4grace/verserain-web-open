// The picture in front of a set in the 經文組 list (src/lib/setThumb.js).
// Falls back to the given icon (or nothing, without one) when the set has no
// background or the picture can't be loaded; `badge` (e.g. a crown for my own sets) sits on
// the picture's corner.
import { useState } from 'react';
import { setThumbUrl } from '../lib/setThumb.js';

export default function SetThumb({ set, icon, badge = null, size = 44, lazy = true }) {
  const url = setThumbUrl(set);
  const [failedUrl, setFailedUrl] = useState(null);
  const sizeStyle = { '--setthumb-size': `${size}px` };
  if (!url || failedUrl === url) return icon ? <span className="ui-setthumb ui-setthumb--icon" style={sizeStyle}>{icon}</span> : null;
  return (
    <span className="ui-setthumb" style={sizeStyle}>
      <img src={url} alt="" loading={lazy ? 'lazy' : 'eager'} decoding="async" width={size} height={size} onError={() => setFailedUrl(url)} />
      {badge && <span className="ui-setthumb__badge">{badge}</span>}
    </span>
  );
}
