type Format = "csv" | "json";
enum FormatName {
  Csv = "csv",
  Json = "json",
}
const format: Format = "csv";
console.log(format, FormatName.Json);
