/**
 * Posts the buyer's browser to PayU's hosted checkout.
 *
 * PayU does not accept an XHR here — it expects a real form POST, so the browser
 * navigates away and PayU redirects back to our surl/furl. One implementation,
 * because the checkout and the retry-payment flow must behave identically.
 */
export const submitPayuForm = ({ action, params }) => {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action;

  Object.entries(params || {}).forEach(([key, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = key;
    input.value = value == null ? "" : String(value);
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
};
