import { HealthSyncPayloadInput } from './healthBridge';

interface DayAccumulator {
  steps: number;
  activeCalories: number;
  distanceKm: number;
  hrSum: number;
  hrCount: number;
  sleepMinutes: number;
}

function getAttr(tag: string, attrName: string): string | null {
  const marker = `${attrName}="`;
  const start = tag.indexOf(marker);
  if (start === -1) return null;
  const valStart = start + marker.length;
  const end = tag.indexOf('"', valStart);
  if (end === -1) return null;
  return tag.slice(valStart, end);
}

function parseAppleDateMs(raw: string): number | null {
  // Format: "2026-12-12 22:30:00 +0700"
  const normalized = raw.replace(' ', 'T').replace(' +', '+').replace(' -', '-');
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Streaming chunked parser for Apple Health export.xml.
 * Reads 1 MB chunks via File.slice() so large iPhone exports stay safe on mobile RAM.
 */
export async function parseAppleHealthXml(
  file: File,
  userId: string,
  onProgress?: (pct: number) => void
): Promise<HealthSyncPayloadInput[]> {
  if (file.name.toLowerCase().endsWith('.zip')) {
    throw new Error(
      'File masih terkompresi (.zip). Ekstrak file di aplikasi Files iPhone lalu pilih file export.xml di dalamnya.'
    );
  }

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);
  const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;

  const byDate = new Map<string, DayAccumulator>();
  const ensureDay = (dateStr: string): DayAccumulator => {
    let entry = byDate.get(dateStr);
    if (!entry) {
      entry = {
        steps: 0,
        activeCalories: 0,
        distanceKm: 0,
        hrSum: 0,
        hrCount: 0,
        sleepMinutes: 0,
      };
      byDate.set(dateStr, entry);
    }
    return entry;
  };

  const CHUNK_SIZE = 1024 * 1024; // 1 MB
  const decoder = new TextDecoder('utf-8');
  let carry = '';
  let offset = 0;

  while (offset < file.size) {
    const end = Math.min(file.size, offset + CHUNK_SIZE);
    const buffer = await file.slice(offset, end).arrayBuffer();
    const chunkText = carry + decoder.decode(buffer, { stream: end < file.size });
    const lastNl = chunkText.lastIndexOf('\n');

    let processPart = chunkText;
    if (end < file.size && lastNl !== -1) {
      processPart = chunkText.slice(0, lastNl);
      carry = chunkText.slice(lastNl + 1);
    } else {
      carry = '';
    }

    const lines = processPart.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.includes('<Record ')) continue;

      const type = getAttr(line, 'type');
      const startDateRaw = getAttr(line, 'startDate');
      if (!type || !startDateRaw || startDateRaw.length < 10) continue;

      const dateStr = startDateRaw.slice(0, 10);
      if (dateStr < cutoffStr) continue;

      if (type === 'HKQuantityTypeIdentifierStepCount') {
        const val = parseFloat(getAttr(line, 'value') || '0');
        if (val > 0) ensureDay(dateStr).steps += val;
      } else if (type === 'HKQuantityTypeIdentifierActiveEnergyBurned') {
        const val = parseFloat(getAttr(line, 'value') || '0');
        if (val > 0) ensureDay(dateStr).activeCalories += val;
      } else if (type === 'HKQuantityTypeIdentifierHeartRate') {
        const val = parseFloat(getAttr(line, 'value') || '0');
        if (val > 25 && val < 240) {
          const day = ensureDay(dateStr);
          day.hrSum += val;
          day.hrCount += 1;
        }
      } else if (type === 'HKQuantityTypeIdentifierDistanceWalkingRunning') {
        const val = parseFloat(getAttr(line, 'value') || '0');
        const unit = getAttr(line, 'unit') || 'km';
        if (val > 0) {
          let km = val;
          if (unit === 'mi') km = val * 1.60934;
          else if (unit === 'm') km = val / 1000;
          ensureDay(dateStr).distanceKm += km;
        }
      } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
        const val = getAttr(line, 'value') || '';
        const isAsleep = val.includes('Asleep');
        if (isAsleep) {
          const endDateRaw = getAttr(line, 'endDate');
          const sMs = parseAppleDateMs(startDateRaw);
          const eMs = endDateRaw ? parseAppleDateMs(endDateRaw) : null;
          if (sMs && eMs && eMs > sMs) {
            const mins = Math.round((eMs - sMs) / 60000);
            if (mins > 0 && mins <= 960) {
              ensureDay(dateStr).sleepMinutes += mins;
            }
          }
        }
      }
    }

    offset = end;
    if (onProgress && file.size > 0) {
      onProgress(Math.min(100, Math.round((offset / file.size) * 100)));
    }
    // Yield briefly to keep UI responsive on mobile Safari
    await new Promise((r) => setTimeout(r, 0));
  }

  return Array.from(byDate.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 30)
    .map(([date, d]) => ({
      user_id: userId,
      source: 'apple_health',
      date,
      steps: d.steps > 0 ? Math.round(d.steps) : undefined,
      active_calories: d.activeCalories > 0 ? Math.round(d.activeCalories) : undefined,
      heart_rate_avg: d.hrCount > 0 ? Math.round(d.hrSum / d.hrCount) : undefined,
      sleep_minutes: d.sleepMinutes > 0 ? Math.round(d.sleepMinutes) : undefined,
      distance_km: d.distanceKm > 0 ? Math.round(d.distanceKm * 100) / 100 : undefined,
    }));
}
