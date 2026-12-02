import { useState } from 'react';

/**
 * Explains when the page can't use the browser features the editor needs:
 * an insecure origin (e.g. http://0.0.0.0 or a LAN address) turns off WebCodecs
 * and Web Serial, and some browsers lack WebCodecs entirely.
 */
export function EnvironmentBanner() {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  const secure = window.isSecureContext;
  const webcodecs = typeof VideoDecoder !== 'undefined';
  if (secure && webcodecs) return null;

  const loc = window.location;
  const localUrl = `${loc.protocol}//localhost${loc.port ? `:${loc.port}` : ''}${loc.pathname}`;
  const isFile = loc.protocol === 'file:';

  return (
    <div className="env-banner" role="alert" data-testid="env-banner">
      <div className="env-text">
        {isFile ? (
          <>
            <strong>Open this through a local web server, not as a file.</strong> In the unzipped folder run{' '}
            <code>python3 -m http.server --bind 127.0.0.1 8000</code>, then open <code>http://localhost:8000</code>.
          </>
        ) : !secure ? (
          <>
            <strong>This address isn't treated as secure</strong> ({loc.host}), so the browser has turned off video
            decoding, export and SmartKnob support. Open{' '}
            <a href={localUrl}>
              <code>{localUrl}</code>
            </a>{' '}
            on this computer instead, or serve over HTTPS (for example GitHub Pages). <code>0.0.0.0</code> and network
            addresses like <code>192.168.x.x</code> only work over HTTPS.
          </>
        ) : (
          <>
            <strong>This browser can't decode or export video here</strong> (no WebCodecs). Use a recent Chrome, Edge,
            Firefox or Safari.
          </>
        )}
      </div>
      <button className="flag" title="Dismiss" onClick={() => setHidden(true)}>
        ✕
      </button>
    </div>
  );
}
