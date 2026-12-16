export function rowsCSV(rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return (
    "text,href,src\r\n" +
    rows.map((row) => [row.text, row.href, row.src].map(cell).join(",")).join("\r\n")
  );
}
