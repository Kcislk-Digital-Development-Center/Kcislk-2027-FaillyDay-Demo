(function () {
  "use strict";

  const t = window.FamilyDayI18n?.t ?? String.raw;
  const MAX_SIZE = 2 * 1024 * 1024;

  function elements(node, name) {
    return Array.from(node.getElementsByTagNameNS("*", name));
  }

  function readXml(zip, path, optional = false) {
    const entry = zip.file(path);
    if (!entry) {
      if (optional) return Promise.resolve(null);
      throw new Error("Excel 缺少必要的工作表資料。");
    }

    // 僅解壓需要的 XML，限制解壓後的大小。
    return new Promise((resolve, reject) => {
      const chunks = [];
      let length = 0;
      const stream = entry.internalStream("uint8array");
      stream.on("data", bytes => {
        length += bytes.length;
        if (length > MAX_SIZE) {
          stream.pause();
          reject(new Error("Excel 工作表內容過大，請使用範例的兩個欄位。"));
          return;
        }
        chunks.push(bytes);
      }).on("error", () => reject(new Error("無法讀取 Excel 工作表。")))
        .on("end", () => {
          const decoder = new TextDecoder();
          const text = chunks.map(bytes => decoder.decode(bytes, { stream: true })).join("") + decoder.decode();
          if (/<!DOCTYPE/i.test(text)) {
            reject(new Error("Excel 工作表格式有誤。"));
            return;
          }
          const xml = new DOMParser().parseFromString(text, "application/xml");
          if (elements(xml, "parsererror").length) reject(new Error("Excel 工作表格式有誤。"));
          else resolve(xml);
        }).resume();
    });
  }

  function firstSheetPath(workbook, relationships) {
    const sheet = elements(workbook, "sheet")[0];
    const relationshipId = sheet && Array.from(sheet.attributes).find(attribute => attribute.localName === "id")?.value;
    const relationship = elements(relationships, "Relationship").find(element => element.getAttribute("Id") === relationshipId);
    if (!relationship || relationship.getAttribute("TargetMode") === "External") {
      throw new Error("找不到 Excel 的第一個工作表。");
    }
    const base = "https://workbook.invalid/xl/workbook.xml";
    const location = new URL(relationship.getAttribute("Target"), base);
    if (location.origin !== new URL(base).origin || !location.pathname.startsWith("/xl/worksheets/")) {
      throw new Error("Excel 的工作表位置有誤。");
    }
    return location.pathname.slice(1);
  }

  function cellText(cell, strings) {
    const type = cell.getAttribute("t");
    const value = elements(cell, "v")[0]?.textContent ?? "";
    if (type === "s") return strings[Number(value)] ?? "";
    if (type === "inlineStr") return elements(cell, "t").map(text => text.textContent).join("");
    return value;
  }

  function readRows(sheet, strings) {
    const rows = elements(sheet, "row");
    const header = rows.find(row => row.getAttribute("r") === "1");
    const column = cell => cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
    const columns = header ? elements(header, "c") : [];
    const label = cell => cellText(cell, strings).trim().toLowerCase();
    const employeeColumn = columns.filter(cell => ["員工編號", "employee id"].includes(label(cell)));
    const portionsColumn = columns.filter(cell => ["家庭日報名人數", "報名人數", "family day attendees"].includes(label(cell)));
    if (employeeColumn.length !== 1 || portionsColumn.length !== 1) {
      throw new Error("請在第一個工作表的第 1 列填寫「員工編號」與「家庭日報名人數」。");
    }

    const employeeKey = column(employeeColumn[0]);
    const portionsKey = column(portionsColumn[0]);
    const records = [];
    for (const row of rows) {
      if (row === header) continue;
      const cells = new Map(elements(row, "c").map(cell => [column(cell), cell]));
      const employee = cells.get(employeeKey);
      const count = cells.get(portionsKey);
      const employeeNumber = employee ? cellText(employee, strings).trim() : "";
      const countText = count ? cellText(count, strings).trim() : "";
      if (!employeeNumber && !countText && ![employee, count].some(cell => cell && elements(cell, "f").length)) continue;
      const type = count?.getAttribute("t");
      const integerText = ["s", "inlineStr", "str"].includes(type) && /^\d+$/.test(countText);
      const portions = type === null || type === "n"
        ? Number(countText) : integerText ? Number(countText) : NaN;
      const rowNumber = row.getAttribute("r");
      if (!countText || !Number.isSafeInteger(portions) || portions < 0) {
        throw new Error(t`第 ${rowNumber} 列的家庭日報名人數須為 0 或正整數。`);
      }
      if (!employeeNumber) throw new Error(t`第 ${rowNumber} 列缺少員工編號。`);
      records.push({ rowNumber, employeeNumber, portions });
    }
    if (!records.length) throw new Error("Excel 中沒有可匯入的便當資料。");
    return records;
  }

  async function read(file) {
    if (!/\.xlsx$/i.test(file.name)) throw new Error("請選擇 .xlsx 格式的 Excel 檔。");
    if (file.size > MAX_SIZE) throw new Error("請選擇 2 MB 以內的 Excel 檔。");
    let zip;
    try {
      zip = await window.JSZip.loadAsync(await file.arrayBuffer());
    } catch {
      throw new Error("無法開啟此 Excel 檔。請用範例檔另存為 .xlsx 後再試一次。");
    }
    const [workbook, relationships, shared] = await Promise.all([
      readXml(zip, "xl/workbook.xml"), readXml(zip, "xl/_rels/workbook.xml.rels"),
      readXml(zip, "xl/sharedStrings.xml", true)
    ]);
    const strings = shared ? elements(shared, "si").map(item => elements(item, "t").map(text => text.textContent).join("")) : [];
    const sheet = await readXml(zip, firstSheetPath(workbook, relationships));
    return readRows(sheet, strings);
  }

  window.FamilyDayMealRoster = { read };
})();
