export function publicCatalog(stores, products) {
  const groups = new Map();
  for (const product of products) {
    const key = product.catalogGroupId || product.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(product);
  }
  return [...groups.values()].map((members) => {
    const primary = members.find((item) => item.id === item.catalogGroup?.primaryProductId) || members[0];
    return {
      name: primary.name,
      imageUrl: primary.imageUrl,
      category: primary.sellType,
      presentation: primary.sellType === "kg" ? "Por kilogramo" : "Por pieza",
      stores: stores.map((store) => {
        const item = members.find((product) => product.storeId === store.id);
        return { name: store.name, status: !item ? "unknown" : item.stock >= (item.sellType === "kg" ? 0.01 : 1) ? "available" : "out_of_stock" };
      }),
    };
  });
}
