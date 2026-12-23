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

function ticketBodyHtml(order, { kitchenName = 'Room Service', reprint = false } = {}) {
  const money = (n) => formatMoney(n, order.currency, { decimals: 0 })
  const lines = (order.items || [])
    .map(
      (i) => `
      <tr><td class="qty">${esc(i.quantity)}×</td><td class="name">${esc(i.name)}</td><td class="amt">${esc(money(i.total))}</td></tr>
      ${i.note ? `<tr><td></td><td colspan="2" class="note">» ${esc(i.note)}</td></tr>` : ''}`,
    )
    .join('')

  return `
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
  <br>`
}

function ticketCss(scope, width) {
  return `
  ${scope} { width: ${width}; margin: 0; font-family: 'Courier New', ui-monospace, monospace; font-size: 12px; color: #000; background: #fff; }
  ${scope} * { box-sizing: border-box; }
  ${scope} .c { text-align: center; }
  ${scope} .big { font-size: 22px; font-weight: 700; letter-spacing: 1px; }
  ${scope} .hd { font-size: 13px; font-weight: 700; text-transform: uppercase; }
  ${scope} hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
  ${scope} table { width: 100%; border-collapse: collapse; }
  ${scope} td { vertical-align: top; padding: 1px 0; }
  ${scope} .qty { width: 2.6em; font-weight: 700; font-size: 14px; }
  ${scope} .name { font-weight: 700; font-size: 13px; }
  ${scope} .amt { text-align: right; white-space: nowrap; padding-left: 4px; }
  ${scope} .note { font-size: 12px; font-style: italic; }
  ${scope} .row { display: flex; justify-content: space-between; }
  ${scope} .box { border: 1px solid #000; padding: 4px; margin-top: 4px; font-weight: 700; }`
}

export function ticketHtml(order, options = {}) {
  const width = PAPER_SIZES[options.paper]?.width || PAPER_SIZES['80'].width
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(order.orderNumber)}</title>
<style>
  @page { size: ${width} auto; margin: 2mm 3mm; }
  ${ticketCss('body', width)}
</style></head><body>${ticketBodyHtml(order, options)}</body></html>`
}

/**
 * Prints only the selected ticket on both mobile (iOS/Android) and desktop browsers.
 * Mobile browsers ignore iframe.contentWindow.print() and print the parent page instead, so we
 * mount a print-only root on document.body and hide the rest of the page via @media print.
 */
export function printTicket(order, options = {}) {
  return new Promise((resolve) => {
    const width = PAPER_SIZES[options.paper]?.width || PAPER_SIZES['80'].width
    const ROOT_ID = 'smartstay-ticket-print-root'
    const STYLE_ID = 'smartstay-ticket-print-style'

    document.getElementById(ROOT_ID)?.remove()
    document.getElementById(STYLE_ID)?.remove()

    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = `
      #${ROOT_ID} { display: none; }
      @media print {
        @page { size: ${width} auto; margin: 2mm 3mm; }
        html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
        body > *:not(#${ROOT_ID}) { display: none !important; }
        #${ROOT_ID} { display: block !important; }
        ${ticketCss(`#${ROOT_ID}`, width)}
      }
    `

    const root = document.createElement('div')
    root.id = ROOT_ID
    root.innerHTML = ticketBodyHtml(order, options)

    document.head.appendChild(style)
    document.body.appendChild(root)

    let cleaned = false
    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      window.removeEventListener('afterprint', cleanup)
      root.remove()
      style.remove()
      resolve()
    }

    window.addEventListener('afterprint', cleanup)
    setTimeout(() => {
      try {
        window.print()
      } finally {
        // Fallback cleanup for mobile browsers that do not fire afterprint
        setTimeout(cleanup, 2000)
      }
    }, 80)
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
