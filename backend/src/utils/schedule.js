/**
 * Turn a prescription frequency ("BD", "1-0-1", "once daily", "HS", "SOS")
 * into the daily slots shown in the patient's medication schedule.
 */
export function slotsFor(frequency) {
    const f = String(frequency || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!f) return ['morning'];
    const pattern = f.match(/([01])\s*-\s*([01])\s*-\s*([01])/);
    if (pattern) {
        const out = [];
        if (pattern[1] === '1') out.push('morning');
        if (pattern[2] === '1') out.push('afternoon');
        if (pattern[3] === '1') out.push('night');
        return out.length ? out : ['morning'];
    }
    if (/\bsos\b|as needed|prn/.test(f)) return ['as-needed'];
    if (/\bqid\b|4x|four/.test(f)) return ['morning', 'afternoon', 'night'];
    if (/\btds\b|\btid\b|thrice|3x|three/.test(f)) return ['morning', 'afternoon', 'night'];
    if (/\bbd\b|\bbid\b|twice|2x/.test(f)) return ['morning', 'night'];
    if (/\bhs\b|night|bedtime/.test(f)) return ['night'];
    if (/lunch|afternoon|noon/.test(f)) return ['afternoon'];
    return ['morning']; // OD, once, daily, morning, before breakfast…
}

/** "for 5 days" / "2 weeks" / "1 month" -> number of days (null = ongoing) */
export function durationDays(duration) {
    const m = String(duration || '').toLowerCase().match(/(\d+)\s*(day|week|month|year)/);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    return { day: 1, week: 7, month: 30, year: 365 }[m[2]] * n;
}

export const todayKey = (offsetMinutes = 330) => {
    // Patients are in India by default (UTC+5:30); the client can send its own offset
    const d = new Date(Date.now() + offsetMinutes * 60000);
    return d.toISOString().slice(0, 10);
};
