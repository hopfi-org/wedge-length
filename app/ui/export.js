import { element } from './dom.js';

export async function downloadExport(practiceLog) {
  const data = await practiceLog.exportData();
  const { lastExportedAt } = data.settings;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  // The Swedish locale writes dates as YYYY-MM-DD, here in the golfer's own time zone.
  const day = new Date(lastExportedAt).toLocaleDateString('sv');
  element('a', { href: url, download: `wedge-length-${day}.json` }).click();
  // Revoking right away can cancel a download that has not started yet.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  await practiceLog.recordExport(lastExportedAt);
}
