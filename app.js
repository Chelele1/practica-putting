function getSheet() {
  var props = PropertiesService.getScriptProperties();
  var ss = SpreadsheetApp.getActiveSpreadsheet(); 
  if (!ss) {
    var id = props.getProperty('SHEET_ID');
    ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('CHQ Putting');
    props.setProperty('SHEET_ID', ss.getId());
  }
  var sheet = ss.getSheetByName('Practicas app');
  if (!sheet) {
    sheet = ss.insertSheet('Practicas app');
    sheet.appendRow(['Fecha', 'Alumno', 'Practica', 'Palo', 'Pies', 'Intento', 'Resultado', 'Pulgadas', 'ID']);
  }
  return sheet;
}

function setup() {
  Logger.log(getSheet().getParent().getUrl());
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var data = JSON.parse(e.postData.contents);
    if (data.app !== 'CHQ_PUTTING') throw new Error('App incorrecta');
    var sheet = getSheet();
    var found = sheet.getRange('I:I').createTextFinder(data.id).matchEntireCell(true).findNext();
    if (!found) {
      var now = new Date();
      var rows = data.intentos.map(function (i) {
        return [now, "'" + data.alumno, data.practica || 1, i.palo, i.pies, i.intento,
          i.resultado, i.pulgadas === undefined ? '' : i.pulgadas, data.id];
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 9).setValues(rows);
    }
    return reply({ ok: true, id: data.id });
  } catch (error) {
    console.error(error);
    return reply({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

