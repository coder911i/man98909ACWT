const fs = require('fs');
let c = fs.readFileSync('src/services/apiClient.ts', 'utf8');

// Find and replace the map callback
const oldCallback = `  const items = (bo.items as Array<Record<string, unknown>> || []).map((item: Record<string, unknown>) => {
    const it = item as any;
    return {
    productId: String(item.productId || item.product?.id || ''),
    sku: String(item.sku || item.product?.sku || ''),
    name: String(item.name || item.product?.name || ''),
    variantLabel: String(item.variantLabel || item.variant || ''),
    quantity: Number(item.quantity || 1),
    unitPrice: Number(item.unitPrice || item.price || 0),
    unitMrp: Number(item.unitMrp || item.mrp || 0),
    customNotes: item.customNotes ? String(item.customNotes) : undefined,
    imageKey: mapImageKey(String(item.category || 'rudraksha')),
    }
  }
  });`;

const newCallback = `  const items = (bo.items as Array<Record<string, unknown>> || []).map((item: Record<string, unknown>) => {
    const it = item as any;
    return {
      productId: String(it.productId || it.product?.id || ''),
      sku: String(it.sku || it.product?.sku || ''),
      name: String(it.name || it.product?.name || ''),
      variantLabel: String(it.variantLabel || it.variant || ''),
      quantity: Number(it.quantity || 1),
      unitPrice: Number(it.unitPrice || it.price || 0),
      unitMrp: Number(it.unitMrp || it.mrp || 0),
      customNotes: it.customNotes ? String(it.customNotes) : undefined,
      imageKey: mapImageKey(String(it.category || 'rudraksha')),
    };
  });`;

if (c.includes(oldCallback)) {
  c = c.replace(oldCallback, newCallback);
  fs.writeFileSync('src/services/apiClient.ts', c);
  console.log('Fixed');
} else {
  console.log('Old callback not found');
  // Debug: show what we're looking for
  const idx = c.indexOf('const items = (bo.items as Array<Record<string, unknown>>');
  if (idx >= 0) {
    console.log('Found at index:', idx);
    console.log('Context:', c.substring(idx, idx + 500));
  }
}