/**
 * Checking a EUR-Lex citation without asking EUR-Lex.
 *
 * EUR-Lex answers automated traffic with an AWS WAF challenge: HTTP 202 and
 * an empty body, for every URL, real or invented, from GitHub's runners and
 * from the Claude cloud alike. A 202 is a 2xx, so for months the link check
 * counted all twenty EUR-Lex citations as "ok" without having read any of
 * them — a typo in a CELEX number would have passed indefinitely.
 *
 * What a EUR-Lex link depends on is its identifier, and the EU Publications
 * Office resolves identifiers without a WAF in front: /resource/celex/<CELEX>
 * answers 303 (a redirect to the work) for a real act and 404 for a number
 * that does not exist. So the check is done there. ELI links (eli/reg/2009/
 * 1186/oj) are mapped to their CELEX number first; the ELI resolver at
 * data.europa.eu cannot be used for this, because it redirects any number,
 * real or not, straight back to EUR-Lex.
 */

/** ELI act type → CELEX sector-3 descriptor letter. */
const ELI_TYPE = { reg: 'R', dir: 'L', dec: 'D' };

/**
 * The CELEX number a EUR-Lex URL cites, or null if it carries none this
 * understands: `?uri=CELEX:32016R0429`, or an ELI path `/eli/reg/2009/1186/oj`.
 */
export function celexOf(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const uri = u.searchParams.get('uri');
  const fromQuery = uri?.match(/^CELEX:([0-9][0-9]{4}[A-Z]{1,2}[0-9]{4}(?:\([0-9]+\))?)$/i);
  if (fromQuery) return fromQuery[1].toUpperCase();
  const eli = u.pathname.match(/\/eli\/(reg|dir|dec)\/(\d{4})\/(\d{1,4})\/oj\b/);
  if (eli) return `3${eli[2]}${ELI_TYPE[eli[1]]}${eli[3].padStart(4, '0')}`;
  return null;
}

/**
 * Ask the Publications Office whether `celex` names a real act. Returns a
 * result shaped like check-links' check(): a 303/2xx is reported as 200 on
 * the cited URL, a 404 as 404, anything else as unverifiable.
 */
export async function verifyCelex(url, celex, { timeoutMs = 25_000, attempts = 3 } = {}) {
  const api = `https://publications.europa.eu/resource/celex/${encodeURIComponent(celex)}`;
  let last = { status: 0, finalUrl: url, error: 'unreachable' };
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(api, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      try {
        await res.body?.cancel();
      } catch {}
      if (res.status === 303 || (res.status >= 200 && res.status < 300)) {
        return { status: 200, finalUrl: url, error: null, viaCelex: celex };
      }
      if (res.status === 404) return { status: 404, finalUrl: url, error: null, viaCelex: celex };
      last = { status: 0, finalUrl: url, error: `Publications Office HTTP ${res.status} for CELEX ${celex}` };
    } catch (e) {
      const code = e?.name === 'TimeoutError' ? 'timeout' : e?.cause?.code || e?.code || e?.name || 'fetch-error';
      last = { status: 0, finalUrl: url, error: `${code} (Publications Office, CELEX ${celex})` };
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  return last;
}
