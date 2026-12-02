(function () {
  "use strict";

  const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const officeRelationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const packageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";
  const spreadsheetType = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const excelDateTimeFormat = "yyyy/mm/dd hh:mm:ss";
  const headers = ["員工編號", "應領份數", "已領份數", "領取時間"];
  const taipei = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  });

  function excelTime(confirmedAt) {
    const timestamp = Date.parse(confirmedAt);
    if (!Number.isFinite(timestamp)) return null;
    const parts = Object.fromEntries(taipei.formatToParts(timestamp).map(part => [part.type, Number(part.value)]));
    const wallClock = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    // Excel 的日期欄以 1899-12-30 起算，儲存台北當地時間供篩選。
    return (wallClock - Date.UTC(1899, 11, 30)) / 86400000;
  }

  function textCell(reference, value, style = 0) {
    const text = value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return `<c r="${reference}" s="${style}" t="inlineStr"><is><t>${text}</t></is></c>`;
  }

  function worksheet(rows, labelsInLocale) {
    const range = "A1:D" + (rows.length + 1);
    const labels = labelsInLocale.map((header, index) => textCell("ABCD"[index] + "1", header, 1)).join("");
    const data = rows.map((row, index) => {
      const number = index + 2;
      const timestamp = excelTime(row.confirmedAt);
      return `<row r="${number}">${textCell("A" + number, row.employeeNumber)}
        <c r="B${number}"><v>${row.expected}</v></c><c r="C${number}"><v>${row.collected}</v></c>
        ${timestamp === null ? "" : `<c r="D${number}" s="2"><v>${timestamp}</v></c>`}
      </row>`;
    }).join("");
    return `<worksheet xmlns="${spreadsheet}">
      <dimension ref="${range}"/>
      <sheetViews><sheetView workbookViewId="0" showGridLines="0">
        <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      </sheetView></sheetViews>
      <sheetFormatPr defaultRowHeight="18"/>
      <cols><col min="1" max="1" width="19" customWidth="1"/><col min="2" max="3" width="14" customWidth="1"/>
        <col min="4" max="4" width="25" customWidth="1"/></cols>
      <sheetData><row r="1" ht="22" customHeight="1">${labels}</row>${data}</sheetData>
      <autoFilter ref="${range}"/>
    </worksheet>`;
  }

  async function create(rows, language) {
    const localized = language === "en";
    const sheetName = localized ? "Lunch Pickup" : "領餐統計";
    const labels = localized ? ["Employee ID", "Lunches Due", "Collected", "Pickup Time"] : headers;
    const zip = new window.JSZip();
    const add = (path, content) => zip.file(path, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + content);
    add("[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${spreadsheetType}.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${spreadsheetType}.worksheet+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${spreadsheetType}.styles+xml"/>
    </Types>`);
    add("_rels/.rels", `<Relationships xmlns="${packageRelationships}">
      <Relationship Id="rId1" Type="${officeRelationships}/officeDocument" Target="xl/workbook.xml"/>
    </Relationships>`);
    add("xl/workbook.xml", `<workbook xmlns="${spreadsheet}" xmlns:r="${officeRelationships}">
      <bookViews><workbookView/></bookViews><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets>
    </workbook>`);
    add("xl/_rels/workbook.xml.rels", `<Relationships xmlns="${packageRelationships}">
      <Relationship Id="rId1" Type="${officeRelationships}/worksheet" Target="worksheets/sheet1.xml"/>
      <Relationship Id="rId2" Type="${officeRelationships}/styles" Target="styles.xml"/>
    </Relationships>`);
    add("xl/styles.xml", `<styleSheet xmlns="${spreadsheet}">
      <numFmts count="1"><numFmt numFmtId="164" formatCode="${excelDateTimeFormat}"/></numFmts>
      <fonts count="2"><font><sz val="11"/><name val="Microsoft JhengHei"/></font>
        <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft JhengHei"/></font></fonts>
      <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF1B6452"/><bgColor indexed="64"/></patternFill></fill></fills>
      <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="3">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
        <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
        <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
      </cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`);
    add("xl/worksheets/sheet1.xml", worksheet(rows, labels));
    return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: spreadsheetType + ".sheet" });
  }

  window.FamilyDayMealReport = { create };
})();
