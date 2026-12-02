/**
 * MNB Yard OS — jembatan Apps Script → website.
 * Pasang di setiap spreadsheet (Kalkulator HPP, Staff Workspace, Accurate Live, Client Scoring):
 *   Extensions ▸ Apps Script ▸ file baru "WebsiteBridge.gs" ▸ tempel ▸ isi SOURCE ▸ Save.
 *   Project Settings ▸ Script properties: WEBSITE_URL = https://domain-anda, REVALIDATE_TOKEN = (sama dengan env website)
 *   Jalankan sekali fungsi pasangPemicu() lalu izinkan.
 *
 * Panggil kabariWebsite() juga di akhir fungsi sinkron Accurate / menu "Terbitkan harga"
 * supaya website langsung membaca data terbaru (tanpa menunggu cache 5 menit).
 */
var SOURCE = 'accurate'; // ganti: 'hpp' | 'staff' | 'accurate' | 'scoring'

function kabariWebsite() {
  var p = PropertiesService.getScriptProperties();
  var url = p.getProperty('WEBSITE_URL');
  var token = p.getProperty('REVALIDATE_TOKEN');
  if (!url || !token) return;
  try {
    UrlFetchApp.fetch(url.replace(/\/$/, '') + '/api/revalidate', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ token: token, source: SOURCE }),
      muteHttpExceptions: true,
    });
  } catch (e) {
    console.warn('Gagal mengabari website: ' + e);
  }
}

/** Debounce: edit beruntun cukup memicu satu kabar per 30 detik. */
function onEditKabari() {
  var cache = CacheService.getScriptCache();
  if (cache.get('kabar')) return;
  cache.put('kabar', '1', 30);
  kabariWebsite();
}

function pasangPemicu() {
  ScriptApp.getProjectTriggers()
    .filter(function (t) { return t.getHandlerFunction() === 'onEditKabari'; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('onEditKabari').forSpreadsheet(SpreadsheetApp.getActive()).onChange().create();
}
