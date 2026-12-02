import { describe, expect, it } from 'vitest';
import { safeJson } from '~/lib/json';

const LS = String.fromCharCode(0x2028);
const PS = String.fromCharCode(0x2029);

describe('safeJson', () => {
  it('cannot close the script tag it sits in', () => {
    const v = { name: '</script><img src=x onerror=alert(1)>', note: 'a & b <!--', sep: `x${LS}y${PS}z` };
    const out = safeJson(v);
    for (const ch of ['<', '>', '&', LS, PS]) expect(out).not.toContain(ch);
    expect(out).toContain('\\u003c/script\\u003e');
    expect(JSON.parse(out)).toEqual(v);
  });
});
