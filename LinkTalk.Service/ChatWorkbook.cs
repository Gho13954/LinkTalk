using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;
using LinkTalk.Entity;

namespace LinkTalk.Service;

// Minimal SpreadsheetML package. Only the compressed workbook is buffered in memory.
public static class ChatWorkbook
{
    const string Main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const string Office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const string Package = "http://schemas.openxmlformats.org/package/2006/relationships";
    const string Mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    static readonly UTF8Encoding Utf8 = new(false);
    static readonly Regex Escapes = new(@"_x[0-9a-fA-F]{4}_|[\x00-\x08\x0B-\x0D\x0E-\x1F\uFFFE\uFFFF]");

    // Preserve both literal Excel escape sequences and control characters that XML cannot store.
    static string ExcelText(string value) => Escapes.Replace(value, m =>
        m.Length == 1 ? $"_x{(int)m.Value[0]:X4}_" : "_x005F_" + m.Value[1..]);

    static string TabName(string left, string right, HashSet<string> used)
    {
        static string Clean(string name) => string.Concat(name.Select(c =>
            @"\/:*?[]'".Contains(c) || !XmlConvert.IsXmlChar(c) && !char.IsSurrogate(c) ? '·' : c)).Trim();
        static string Fit(string s, int n) => s.Length <= n ? s : s[..(char.IsHighSurrogate(s[n-1]) ? n-1 : n)];
        left = Clean(left);
        right = Clean(right);
        for (int i = 1; ; i++)
        {
            string suffix = i == 1 ? "" : $" ({i})";
            int available = 31 - suffix.Length - 3;
            int split = Math.Min(left.Length, Math.Max(available / 2, available - right.Length));
            string name = Fit(left, split) + " - " + Fit(right, available - split) + suffix;
            if (used.Add(name)) return name;
        }
    }

    public static MemoryStream Create(MessageEntity[][] rooms, Dictionary<int, (string Name, string Account)> people,
        CancellationToken cancellation)
    {
        var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, true))
        {
            Stream Part(string path) => zip.CreateEntry(path, CompressionLevel.Fastest).Open();
            void Save(string path, XElement xml)
            {
                using var part = Part(path);
                xml.Save(part, SaveOptions.DisableFormatting);
            }
            XNamespace ns = Main, rel = Package, office = Office, ct = "http://schemas.openxmlformats.org/package/2006/content-types";
            XElement Relationship(string id, string type, string path) => new(rel + "Relationship",
                new XAttribute("Id", id), new XAttribute("Type", Office + "/" + type), new XAttribute("Target", path));
            XElement Content(string path, string type) => new(ct + "Override", new XAttribute("PartName", "/" + path),
                new XAttribute("ContentType", Mime + type + "+xml"));

            Save("_rels/.rels", new XElement(rel + "Relationships", Relationship("rId1", "officeDocument", "xl/workbook.xml")));
            var types = new XElement(ct + "Types",
                new XElement(ct + "Default", new XAttribute("Extension", "rels"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-package.relationships+xml")),
                Content("xl/workbook.xml", "sheet.main"), Content("xl/styles.xml", "styles"));
            var links = new XElement(rel + "Relationships", Relationship("styles", "styles", "styles.xml"));
            var sheets = new XElement(ns + "sheets");
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "广播" };
            int index = 0;
            (string Name, string Account) Person(int id) => id == 0 ? ("全体成员", "—")
                : people.GetValueOrDefault(id, ($"用户 {id}", $"#{id}"));

            void AddSheet(string title, MessageEntity[] records)
            {
                cancellation.ThrowIfCancellationRequested();
                string id = $"rId{++index}", path = $"worksheets/sheet{index}.xml";
                sheets.Add(new XElement(ns + "sheet", new XAttribute("name", ExcelText(title)),
                    new XAttribute("sheetId", index), new XAttribute(office + "id", id)));
                types.Add(Content("xl/" + path, "worksheet"));
                links.Add(Relationship(id, "worksheet", path));
                using var part = Part("xl/" + path);
                WriteRows(part, records, Person, cancellation);
            }

            // Each room is already ordered by send time. Both directions share the same room file.
            AddSheet("广播", rooms.FirstOrDefault(r => r.Length > 0 && r[0].To == 0) ?? []);
            foreach (var room in rooms.Where(r => r.Length > 0 && r[0].To != 0).OrderByDescending(r => r[^1].Id))
            {
                var first = room[0];
                int a = Math.Min(first.From, first.To), b = Math.Max(first.From, first.To);
                AddSheet(TabName(Person(a).Name, a == b ? "自己" : Person(b).Name, names), room);
            }
            Save("[Content_Types].xml", types);
            Save("xl/workbook.xml", new XElement(ns + "workbook", new XAttribute(XNamespace.Xmlns + "r", office), sheets));
            Save("xl/_rels/workbook.xml.rels", links);
            using var styles = Part("xl/styles.xml");
            styles.Write(Utf8.GetBytes(Styles));
        }
        output.Position = 0;
        return output;
    }

    static void WriteRows(Stream part, MessageEntity[] records, Func<int, (string Name, string Account)> person,
        CancellationToken cancellation)
    {
        using var xml = XmlWriter.Create(part, new XmlWriterSettings { Encoding = Utf8 });
        xml.WriteStartElement("worksheet", Main);
        xml.WriteRaw("""
            <sheetViews><sheetView workbookViewId="0" showGridLines="0">
              <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
            </sheetView></sheetViews>
            <sheetFormatPr defaultRowHeight="21"/>
            <cols>
              <col min="1" max="1" width="24" customWidth="1"/>
              <col min="2" max="5" width="20" customWidth="1"/>
              <col min="6" max="6" width="72" customWidth="1"/>
            </cols>
            """);
        xml.WriteStartElement("sheetData", Main);
        int row = 1;
        void Text(char column, string value, int style)
        {
            // Inline strings prevent formulas and preserve leading zeros in accounts.
            xml.WriteRaw($"<c r=\"{column}{row}\" s=\"{style}\" t=\"inlineStr\"><is><t xml:space=\"preserve\">");
            xml.WriteString(ExcelText(value));
            xml.WriteRaw("</t></is></c>");
        }
        xml.WriteRaw("<row r=\"1\" ht=\"28\" customHeight=\"1\">");
        string[] labels = ["发送时间", "发送人", "发送账号", "接收人", "接收账号", "消息内容"];
        for (int i = 0; i < labels.Length; i++) Text((char)('A' + i), labels[i], 1);
        xml.WriteRaw("</row>");
        foreach (var message in records)
        {
            cancellation.ThrowIfCancellationRequested();
            row++;
            var sender = person(message.From);
            var recipient = person(message.To);
            var date = message.SentAt.LocalDateTime.ToOADate().ToString("R", CultureInfo.InvariantCulture);
            xml.WriteRaw($"<row r=\"{row}\"><c r=\"A{row}\" s=\"2\"><v>{date}</v></c>");
            Text('B', sender.Name, 3);
            Text('C', sender.Account, 3);
            Text('D', recipient.Name, 3);
            Text('E', recipient.Account, 3);
            Text('F', message.Text, 3);
            xml.WriteRaw("</row>");
        }
        xml.WriteEndElement();
        xml.WriteRaw($"<autoFilter ref=\"A1:F{row}\"/>");
        xml.WriteEndElement();
    }

    const string Styles = """
        <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
          <numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm:ss"/></numFmts>
          <fonts count="2">
            <font><sz val="11"/><color rgb="FF203344"/><name val="Calibri"/></font>
            <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
          </fonts>
          <fills count="3">
            <fill><patternFill patternType="none"/></fill>
            <fill><patternFill patternType="gray125"/></fill>
            <fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/><bgColor indexed="64"/></patternFill></fill>
          </fills>
          <borders count="2"><border/><border><bottom style="thin"><color rgb="FFE3EAF3"/></bottom></border></borders>
          <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
          <cellXfs count="4">
            <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
            <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf>
            <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
            <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1" indent="1"/></xf>
          </cellXfs>
          <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
        </styleSheet>
        """;
}
