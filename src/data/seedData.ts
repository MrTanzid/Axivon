export const SAMPLE_MT5_HTML = `<!DOCTYPE html>
<html>
<head><title>MetaTrader 5 Statement</title></head>
<body>
<table>
  <tr><td colspan="13"><b>Orders</b></td></tr>
  <tr><th>Open Time</th><th>Order</th><th>Symbol</th><th>Type</th><th>Volume</th><th>Price</th><th>S / L</th><th>T / P</th><th>Time</th><th>State</th><th>Comment</th></tr>
  <tr><td>2026.11.02 09:15:00</td><td>1001</td><td>EURUSD</td><td>buy</td><td>0.50</td><td>1.08420</td><td>1.08120</td><td>1.09020</td><td>2026.11.02 09:15:00</td><td>filled</td><td></td></tr>
  <tr><td colspan="13"><b>Deals</b></td></tr>
  <tr><th>Time</th><th>Deal</th><th>Symbol</th><th>Type</th><th>Direction</th><th>Volume</th><th>Price</th><th>Order</th><th>Commission</th><th>Fee</th><th>Swap</th><th>Profit</th><th>Balance</th><th>Comment</th></tr>
  <tr><td>2026.11.01 08:00:00</td><td>5000</td><td></td><td>balance</td><td></td><td></td><td></td><td></td><td>0.00</td><td>0.00</td><td>0.00</td><td>10000.00</td><td>10000.00</td><td>Initial Deposit</td></tr>
  <tr><td>2026.11.02 09:15:00</td><td>5001</td><td>EURUSD</td><td>buy</td><td>in</td><td>0.50</td><td>1.08420</td><td>1001</td><td>-2.50</td><td>0.00</td><td>0.00</td><td>0.00</td><td>9997.50</td><td>#9001</td></tr>
  <tr><td>2026.11.02 14:30:00</td><td>5002</td><td>EURUSD</td><td>sell</td><td>out</td><td>0.50</td><td>1.08940</td><td>1002</td><td>-2.50</td><td>0.00</td><td>0.00</td><td>260.00</td><td>10255.00</td><td>#9001</td></tr>
  <tr><td>2026.11.04 10:00:00</td><td>5003</td><td>XAUUSD</td><td>sell</td><td>in</td><td>0.20</td><td>2695.50</td><td>1003</td><td>-2.00</td><td>0.00</td><td>0.00</td><td>0.00</td><td>10253.00</td><td>#9002</td></tr>
  <tr><td>2026.11.04 12:15:00</td><td>5004</td><td>XAUUSD</td><td>buy</td><td>out</td><td>0.10</td><td>2688.00</td><td>1004</td><td>-1.00</td><td>0.00</td><td>0.00</td><td>75.00</td><td>10327.00</td><td>#9002</td></tr>
  <tr><td>2026.11.04 15:40:00</td><td>5005</td><td>XAUUSD</td><td>buy</td><td>out</td><td>0.10</td><td>2682.00</td><td>1005</td><td>-1.00</td><td>0.00</td><td>-1.20</td><td>135.00</td><td>10459.80</td><td>#9002</td></tr>
  <tr><td>2026.11.06 13:20:00</td><td>5006</td><td>GBPUSD</td><td>buy</td><td>in</td><td>0.40</td><td>1.29500</td><td>1006</td><td>-2.00</td><td>0.00</td><td>0.00</td><td>0.00</td><td>10457.80</td><td>#9003</td></tr>
  <tr><td>2026.11.06 16:05:00</td><td>5007</td><td>GBPUSD</td><td>sell</td><td>out</td><td>0.40</td><td>1.29150</td><td>1007</td><td>-2.00</td><td>0.00</td><td>0.00</td><td>-140.00</td><td>10315.80</td><td>#9003</td></tr>
  <tr><td colspan="13"><b>Summary</b></td></tr>
  <tr><td>Total Net Profit:</td><td>315.80</td></tr>
</table>
</body>
</html>`;

export const SAMPLE_MT5_CSV = [
  'Time,Deal,Position,Symbol,Type,Direction,Volume,Price,Commission,Swap,Fee,Profit,Comment',
  '2026.11.10 08:30:00,6001,9101,EURUSD,buy,in,0.50,1.08100,-2.50,0,0,0,London Open',
  '2026.11.10 11:45:00,6002,9101,EURUSD,sell,out,0.50,1.08620,-2.50,0,0,260.00,Target Hit',
  '2026.11.12 14:00:00,6003,9102,USDJPY,sell,in,0.30,153.400,-1.50,0,0,0,NY Pullback',
  '2026.11.12 15:20:00,6004,9102,USDJPY,buy,out,0.30,153.750,-1.50,0,0,-68.50,Stopped Out',
].join('\n');
