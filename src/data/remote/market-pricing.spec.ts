import { parseDojiGoldQuote, parseDojiGoldXmlQuote } from "./market-pricing";

function expect(condition: boolean, message: string) {
	if (!condition) {
		throw new Error(message);
	}
}

function expectEqual<T>(actual: T, expected: T, message: string) {
	if (actual !== expected) {
		throw new Error(`${message} (expected ${String(expected)}, got ${String(actual)})`);
	}
}

function run() {
	const sampleHtml = `
		<div id="bang-gia-theo-vung-mien">
			<h2 class="title_bang"> Bảng giá tại Hà Nội</h2>
			<table class="goldprice-view sticky-enabled">
				<tbody>
					<tr class="odd"><td class="label">SJC - Bán Lẻ</td><td>16980</td><td>17280</td></tr>
					<tr class="even"><td class="label">NHẪN TRÒN 9999 HƯNG THỊNH VƯỢNG</td><td>16980</td><td>17280</td></tr>
				</tbody>
			</table>
			<div>Cập nhập lúc: 17:37 15/04/2026</div>
		</div>
	`;

	const quote = parseDojiGoldQuote(sampleHtml);

	expectEqual(quote.symbol, "GOLD", "Gold quote should resolve the GOLD symbol.");
	expectEqual(quote.status, "live", "Doji Hưng Thịnh Vượng quote should parse as live pricing.");
	expectEqual(quote.price, 169800000, "Gold quote should use the official Doji buy-back price in VND per lượng.");
	expectEqual(quote.asOf, "2026-04-15T17:37:00+07:00", "Gold quote should parse the published Doji update timestamp.");
	expect(quote.source?.includes("DOJI") ?? false, "Gold quote should identify the official Doji source.");

	const sampleXml = `
		<?xml version='1.0' encoding='utf-8'?>
		<GoldList><LED>
			<DateTime>03:24 08-06-2026</DateTime>
			<Row Name='Miếng SJC (Loại 1L) - Bán Lẻ' Key='doji_0' Sell='14,380' Buy='13,880' />
			<Row Name='NHẪN TRÒN 9999 HƯNG THỊNH VƯỢNG' Key='doji_3' Sell='14,380' Buy='13,880' />
		</LED></GoldList>
	`;

	const xmlQuote = parseDojiGoldXmlQuote(sampleXml);
	expectEqual(xmlQuote.symbol, "GOLD", "XML quote should resolve the GOLD symbol.");
	expectEqual(xmlQuote.status, "live", "XML quote should parse as live pricing.");
	expectEqual(xmlQuote.price, 138800000, "XML quote should convert nghìn VNĐ/chỉ into VND/lượng.");
	expectEqual(xmlQuote.asOf, "2026-06-08T03:24:00+07:00", "XML quote should parse DateTime into ISO timestamp.");
	expect(xmlQuote.source?.includes("DOJI") ?? false, "XML quote should identify DOJI source.");
}

run();
