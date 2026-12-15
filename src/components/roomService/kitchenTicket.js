import { formatMoney } from '../../utils/money'

/**
 * Prints a room service ticket on the kitchen's receipt (thermal) printer.
 *
 * The ticket is laid out for 80 mm or 58 mm roll paper and printed from a hidden frame, so the
 * page itself is untouched. Make the thermal printer this computer's default printer. To print
 * without the print dialog, open the admin in Chrome or Edge started with --kiosk-printing.
 */

export const PAPER_SIZES = { '80': { label: '80 mm', width: '72mm' }, '58': { label: '58 mm', width: '48mm' } }

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const timeOf = (d) => {
  try {
    return new Date(d).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export function ticketHtml(order, { kitchenName = 'Room Service', paper = '80', reprint = false } = {}) {
  const width = PAPER_SIZES[paper]?.width || PAPER_SIZES['80'].width
  const money = (n) => formatMoney(n, order.currency, { decimals: 0 })
  const lines = (order.items || [])
    .map(
      (i) => `
      <tr><td class="qty">${esc(i.quantity)}×</td><td class="name">${esc(i.name)}</td><td class="amt">${esc(money(i.total))}</td></tr>
      ${i.note ? `<tr><td></td><td colspan="2" class="note">» ${esc(i.note)}</td></tr>` : ''}`,
    )
    .join('')

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(order.orderNumber)}</title>
<style>
  @page { size: ${width} auto; margin: 2mm 3mm; }
  * { box-sizing: border-box; }
  body { width: ${width}; margin: 0; font-family: 'Courier New', ui-monospace, monospace; font-size: 12px; color: #000; }
  .c { text-align: center; }
  .big { font-size: 22px; font-weight: 700; letter-spacing: 1px; }
  .hd { font-size: 13px; font-weight: 700; text-transform: uppercase; }
  hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { vertical-align: top; padding: 1px 0; }
  .qty { width: 2.6em; font-weight: 700; font-size: 14px; }
  .name { font-weight: 700; font-size: 13px; }
  .amt { text-align: right; white-space: nowrap; padding-left: 4px; }
  .note { font-size: 12px; font-style: italic; }
  .row { display: flex; justify-content: space-between; }
  .box { border: 1px solid #000; padding: 4px; margin-top: 4px; font-weight: 700; }
</style></head><body>
  <div class="c hd">${esc(kitchenName)}</div>
  ${reprint ? '<div class="c">*** REPRINT ***</div>' : ''}
  <hr>
  <div class="c big">ROOM ${esc(order.roomNumber || '—')}</div>
  <div class="c">${esc(order.guestName || '')}</div>
  <hr>
  <div class="row"><span>Order</span><b>${esc(order.orderNumber)}</b></div>
  <div class="row"><span>Placed</span><span>${esc(timeOf(order.createdAt))}</span></div>
  ${order.deliveryTime ? `<div class="row"><span>Deliver</span><b>${esc(order.deliveryTime)}</b></div>` : ''}
  <hr>
  <table>${lines}</table>
  ${order.notes ? `<div class="box">NOTE: ${esc(order.notes)}</div>` : ''}
  <hr>
  <div class="row"><span>Subtotal</span><span>${esc(money(order.subtotal))}</span></div>
  ${Number(order.tax) ? `<div class="row"><span>Tax</span><span>${esc(money(order.tax))}</span></div>` : ''}
  <div class="row"><b>TOTAL</b><b>${esc(money(order.total))}</b></div>
  <div class="c box">${order.chargedToRoom ? 'CHARGED TO ROOM BILL' : 'NOT ON ROOM BILL - COLLECT PAYMENT'}</div>
  <br>
  <div class="c">Guest signature</div>
  <br><br>
  <div class="c">_________________________</div>
  <br>
</body></html>`
}

/** Prints the ticket; resolves once the print dialog has been handed the page (not when paper comes out). */
export function printTicket(order, options) {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
    document.body.appendChild(frame)
    const doc = frame.contentWindow.document
    doc.open()
    doc.write(ticketHtml(order, options))
    doc.close()
    const go = () => {
      try {
        frame.contentWindow.focus()
        frame.contentWindow.print()
      } finally {
        // Give the browser time to spool before the frame goes away
        setTimeout(() => frame.remove(), 1500)
        resolve()
      }
    }
    // Let fonts and layout settle
    setTimeout(go, 150)
  })
}

/** A short chime for new orders (no audio file needed). */
export function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    ;[880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      osc.type = 'sine'
      const t = ctx.currentTime + i * 0.18
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.4)
    })
    setTimeout(() => ctx.close(), 1000)
  } catch {
    /* audio blocked until the user interacts with the page */
  }
}
