"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const market_pricing_1 = require("./market-pricing");
function expect(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}
function expectEqual(actual, expected, message) {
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
    const quote = (0, market_pricing_1.parseDojiGoldQuote)(sampleHtml);
    expectEqual(quote.symbol, "GOLD", "Gold quote should resolve the GOLD symbol.");
    expectEqual(quote.status, "live", "Doji Hưng Thịnh Vượng quote should parse as live pricing.");
    expectEqual(quote.price, 169800000, "Gold quote should use the official Doji buy-back price in VND per lượng.");
    expectEqual(quote.asOf, "2026-04-15T17:37:00+07:00", "Gold quote should parse the published Doji update timestamp.");
    expect(quote.source?.includes("DOJI") ?? false, "Gold quote should identify the official Doji source.");
}
run();
