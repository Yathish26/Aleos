// Razorpay Standard Checkout in the browser. The server makes the order (and answers { checkout }); this opens
// Razorpay's payment window for it, and the page then sends what Razorpay hands back to the server to verify.
const CHECKOUT_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'

let loading = null

// Loads Razorpay's script once, the first time someone pays
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CHECKOUT_SCRIPT
    script.async = true
    script.onload = () => resolve(window.Razorpay)
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('Could not load Razorpay. Please check your internet connection and try again.'))
    }
    document.body.appendChild(script)
  })
  return loading
}

// Opens Checkout for the server's order. Resolves with { razorpay_order_id, razorpay_payment_id,
// razorpay_signature } once paid. Rejects with error.cancelled = true if the window is closed without paying.
export async function payWithRazorpay(checkout) {
  const Razorpay = await loadRazorpay()
  return new Promise((resolve, reject) => {
    // Checkout lets the payer retry after a failed attempt, so a failure only matters if they then close it
    let lastFailure = ''
    const rzp = new Razorpay({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      prefill: checkout.prefill,
      theme: { color: '#0b2e67' },
      handler: resolve,
      modal: {
        ondismiss: () => {
          const error = new Error(lastFailure ? `Payment failed: ${lastFailure}` : 'Payment cancelled. No money was taken.')
          error.cancelled = true
          reject(error)
        },
      },
    })
    rzp.on('payment.failed', (response) => {
      lastFailure = response.error?.description || 'the payment did not go through'
    })
    rzp.open()
  })
}
