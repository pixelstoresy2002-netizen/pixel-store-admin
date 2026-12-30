import assert from 'node:assert/strict';
import test from 'node:test';

import { buildCreatePayload, buildPatchPayload, buildVariantConfiguration, draftFromProduct, emptyProductDraft, formatUsdCents, parseUsdCents, productErrorMessage, ProductSaveError, saveProductDraft, VARIANT_CREATION_UNAVAILABLE } from './product-editor.ts';
import type { AdminProduct } from '../types/api.ts';
import { changeProductGallery, defaultImageOption, productGalleryOrder, selectOptionImage } from './product-editor.ts';

const id = '550e8400-e29b-41d4-a716-446655440010';
const categoryId = '550e8400-e29b-41d4-a716-446655440011';
const brandId = '550e8400-e29b-41d4-a716-446655440012';
const updatedAt = '2026-12-14T12:00:00.000Z';
const product: AdminProduct = {
  id, sku: 'LEGACY_1', slug: 'pixel-one', name: { ar: 'منتج', en: 'منتج' },
  description: { ar: 'وصف', en: 'وصف' }, condition: 'NEW', isActive: false,
  stockStatus: 'IN_STOCK', priceUsdCents: 12345, updatedAt,
  category: { id: categoryId, slug: 'devices', name: { ar: 'أجهزة', en: 'Devices' } },
  brand: { id: brandId, slug: 'pixel', name: 'Pixel' },
  variants: { enabled: false, axisName: null, representative: null, items: [] },
  images: [], merchandising: { isBestSeller: false, isNewArrival: false, isFeatured: false, sortOrder: 0 },
};

test('decimal USD conversion is exact, bounded, and rejects extra precision', () => {
  for (const [text, expected] of [['0', 0], ['0.01', 1], ['1.2', 120], ['1234.56', 123456], ['1000000.00', 100_000_000]] as const) {
    assert.equal(parseUsdCents(text), expected);
    assert.equal(parseUsdCents(formatUsdCents(expected)), expected);
  }
  for (const invalid of ['', '-1', '1.234', '1e2', '1,000', '.25', '1000000.01', '9007199254740991']) {
    assert.throws(() => parseUsdCents(invalid));
  }
  assert.throws(() => formatUsdCents(-1));
  assert.throws(() => formatUsdCents(100_000_001));
});

test('new product drafts generate bounded ASCII links from Arabic, accents and punctuation', () => {
  for (const nameAr of ['محول طاقة','Écran & Clavier','!!!','حاسوب '.repeat(32)]) {
    const draft = {...emptyProductDraft(),nameAr,categoryId,brandId,priceUsd:'1.00'};
    const payload=buildCreatePayload(draft);
    assert.match(payload.slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(payload.slug.length <= 120);
    assert.equal(buildCreatePayload(draft).slug,payload.slug);
    assert.notEqual(buildCreatePayload({...draft,slugSeed:crypto.randomUUID()}).slug,payload.slug);
    assert.ok(!('sku' in payload) && !('slugSeed' in payload));
  }
});

test('create sends only permitted Arabic-first fields and generated SKU omission', () => {
  const draft = { ...emptyProductDraft(), slug: 'pixel-one', nameAr: ' منتج ', priceUsd: '123.45', categoryId, brandId };
  assert.deepEqual(buildCreatePayload(draft), { slug: 'pixel-one', nameAr: 'منتج', priceUsdCents: 12345, categoryId, brandId });
  assert.deepEqual(buildCreatePayload({ ...draft, nameEn: 'Product', descriptionAr: 'وصف', descriptionEn: 'Description' }),
    { slug: 'pixel-one', nameAr: 'منتج', priceUsdCents: 12345, categoryId, brandId, nameEn: 'Product', descriptionAr: 'وصف', descriptionEn: 'Description' });
  const oldDraft = { ...draft, sku: 'legacy sku' };
  assert.equal('sku' in buildCreatePayload(oldDraft), false);
});

test('simple and variant creation retain a prefilled gallery draft without issuing a write', async () => {
  for (const variantsEnabled of [false, true]) {
    const draft = { ...emptyProductDraft(), variantsEnabled,
      gallery: [{ key: id, mediaId: id, altAr: null, altEn: 'Detail' }] };
    let writes = 0;
    await assert.rejects(saveProductDraft(undefined, draft, async () => { writes++; return product; }),
      (error: unknown) => error instanceof ProductSaveError && error.draft === draft &&
        !error.created && error.message.includes('gallery in one save'));
    assert.equal(writes, 0);
  }
});

test('edit preserves legacy SKU, omitted translations, and optimistic version', () => {
  const draft = draftFromProduct(product);
  assert.equal(draft.nameEn, product.name.en);
  assert.equal(draft.descriptionEn, product.description.en);
  assert.equal(buildPatchPayload(product, draft), null);
  assert.deepEqual(buildPatchPayload(product, { ...draft, nameEn: '', descriptionEn: '' }),
    { id, expectedUpdatedAt: updatedAt, nameEn: null, descriptionEn: null });
  assert.deepEqual(buildPatchPayload(product, { ...draft, nameAr: 'منتج جديد', stockStatus: 'ON_REQUEST' }),
    { id, expectedUpdatedAt: updatedAt, nameAr: 'منتج جديد', stockStatus: 'ON_REQUEST' });
  const staleDraft = { ...draft, sku: '', slug: 'different' };
  assert.equal(buildPatchPayload(product, staleDraft), null);
});

test('edit clears an existing English translation explicitly and omits untouched values', () => {
  const translated = { ...product, name: { ar: 'منتج', en: 'Product' }, description: { ar: 'وصف', en: 'Description' } };
  const draft = draftFromProduct(translated);
  assert.equal(buildPatchPayload(translated, draft), null);
  assert.deepEqual(buildPatchPayload(translated, { ...draft, nameEn: '' }), { id, expectedUpdatedAt: updatedAt, nameEn: null });
});

test('variant serialization keeps stable IDs, archives, order, image IDs and integer cents', () => {
  const variantId = '550e8400-e29b-41d4-a716-446655440020';
  const imageId = '550e8400-e29b-41d4-a716-446655440021';
  const configured: AdminProduct = { ...product, variants: { enabled: true, axisName: 'Capacity', representative: null,
    items: [{ id: variantId, value: '64 GB', priceUsdCents: 800, stockStatus: 'IN_STOCK', imageId, imageUrl: null, sortOrder: 0, isActive: true }] } };
  const draft = draftFromProduct(configured);
  draft.variants = [
    { key: 'new', value: '128 GB', priceUsd: '12.34', stockStatus: 'ON_REQUEST', imageId: '', isActive: true },
    { ...draft.variants[0], isActive: false },
  ];
  const patch = buildPatchPayload(configured, draft);
  assert.deepEqual(patch, { id, expectedUpdatedAt: updatedAt, variantConfiguration: { enabled: true, axisName: 'Capacity', variants: [
    { value: '128 GB', priceUsdCents: 1234, stockStatus: 'ON_REQUEST', sortOrder: 0, isActive: true },
    { id: variantId, value: '64 GB', priceUsdCents: 800, stockStatus: 'IN_STOCK', imageId, sortOrder: 1, isActive: false },
  ] } });
});

test('disabling requires archival and sends the archived stable IDs', () => {
  const configured: AdminProduct = { ...product, variants: { enabled: true, axisName: 'Size', representative: null,
    items: [{ id, value: 'Large', priceUsdCents: 500, stockStatus: 'OUT_OF_STOCK', imageId: null, imageUrl: null, sortOrder: 0, isActive: true }] } };
  const draft = draftFromProduct(configured);
  draft.variantsEnabled = false;
  assert.throws(() => buildVariantConfiguration(draft), /Archive every active/);
  draft.variants[0].isActive = false;
  assert.deepEqual(buildVariantConfiguration(draft), { enabled: false, variants: [{ id, value: 'Large', priceUsdCents: 500, stockStatus: 'OUT_OF_STOCK', imageId: null, sortOrder: 0, isActive: false }] });
  assert.equal(buildPatchPayload(configured, { ...draft, isActive: true })?.isActive, true);
});

test('duplicate normalized values include archived entries', () => {
  const draft = emptyProductDraft(); draft.isActive = false; draft.variantsEnabled = true; draft.axisName = 'Size';
  draft.variants = [
    { key: 'a', value: '64 GB', priceUsd: '1.00', stockStatus: 'IN_STOCK', imageId: '', isActive: true },
    { key: 'b', value: ' 64   gb ', priceUsd: '2.00', stockStatus: 'IN_STOCK', imageId: '', isActive: false },
  ];
  assert.throws(() => buildVariantConfiguration(draft), /Duplicate variant/);
});

test('existing variant products can be published and missing variant data fails closed', () => {
  const draft = draftFromProduct(product); draft.variantsEnabled = true; draft.axisName = 'Size'; draft.isActive = true;
  draft.variants = [{ key: 'a', value: 'Large', priceUsd: '1.00', stockStatus: 'IN_STOCK', imageId: '', isActive: true }];
  assert.equal(buildPatchPayload(product, draft)?.isActive, true);
  draft.isActive = false;
  assert.throws(() => buildPatchPayload({ ...product, variants: undefined }, draft), /not released/);
});

test('backend validation and conflict errors are actionable and keep request IDs', () => {
  const validation = Object.assign(new Error('Product fields are invalid.'), { code: 'VALIDATION_ERROR', status: 400, requestId: 'abc' });
  assert.match(productErrorMessage(validation), /Check required names/);
  assert.match(productErrorMessage(validation), /Request ID: abc/);
  const conflict = Object.assign(new Error('Conflict'), { code: 'PRODUCT_CONFLICT', status: 409 });
  assert.match(productErrorMessage(conflict), /Refresh before retrying/);
});

test('new variant product is blocked before POST or PATCH, preserving the draft', async () => {
  const draft = { ...emptyProductDraft(), slug: 'pixel-one', nameAr: 'منتج', categoryId, brandId,
    priceUsd: '123.45', variantsEnabled: true, isActive: false, axisName: 'Capacity',
    variants: [{ key: 'new', value: '64 GB', priceUsd: '8.00', stockStatus: 'IN_STOCK' as const, imageId: '', isActive: true }] };
  const mutations: string[] = [];
  let failure: ProductSaveError | undefined;
  try { await saveProductDraft(undefined, draft, async (method) => {
    mutations.push(method);
    return product;
  }); } catch (error) { if (error instanceof ProductSaveError) failure = error; else throw error; }
  assert.deepEqual(mutations, []);
  assert.equal(failure?.message, VARIANT_CREATION_UNAVAILABLE);
  assert.equal(failure?.created, false);
  assert.equal(failure?.product, undefined);
  assert.deepEqual(failure?.draft, draft);
});

test('atomic variant create sends one POST without initial IDs or images', async () => {
  const draft = { ...emptyProductDraft(), slug: 'pixel-one', nameAr: 'منتج', categoryId, brandId,
    priceUsd: '123.45', variantsEnabled: true, isActive: false, axisName: 'Capacity',
    variants: [{ key: 'local', value: '64 GB', priceUsd: '8.05', stockStatus: 'ON_REQUEST' as const, imageId: '', isActive: true }] };
  const saved: AdminProduct = { ...product, variants: { enabled: true, axisName: 'Capacity', representative: null,
    items: [{ id, value: '64 GB', priceUsdCents: 805, stockStatus: 'ON_REQUEST', imageId: null, imageUrl: null, sortOrder: 0, isActive: true }] } };
  const calls: Array<{ method: string; payload: unknown }> = [];
  const result = await saveProductDraft(undefined, draft, async (method, payload) => { calls.push({ method, payload }); return saved; }, undefined, async () => true, async () => true);
  assert.deepEqual(calls, [{ method: 'POST', payload: { slug: 'pixel-one', nameAr: 'منتج', categoryId, brandId, priceUsdCents: 12345,
    variantConfiguration: { enabled: true, axisName: 'Capacity', variants: [{ value: '64 GB', priceUsdCents: 805, stockStatus: 'ON_REQUEST', sortOrder: 0, isActive: true }] } } }]);
  assert.equal(result.variants?.items[0].id, id);
});

test('initial images and IDs, invalid prices and publication requests are rejected before mutation', async () => {
  const draft = { ...emptyProductDraft(), slug: 'pixel-one', nameAr: 'منتج', categoryId, brandId, priceUsd: '1.00',
    variantsEnabled: true, isActive: false, axisName: 'Size', variants: [{ key: 'local', value: 'Large', priceUsd: '2.00', stockStatus: 'IN_STOCK' as const, imageId: '', isActive: true }] };
  let calls = 0;
  for (const invalid of [
    { ...draft, variants: [{ ...draft.variants[0], imageId: id }] },
    { ...draft, variants: [{ ...draft.variants[0], id }] },
    { ...draft, variants: [{ ...draft.variants[0], priceUsd: '1.001' }] },
    { ...draft, isActive: true }, { ...draft, condition: 'USED' as const },
  ]) {
    await assert.rejects(saveProductDraft(undefined, invalid, async () => { calls++; return product; }, undefined, async () => true, async () => true), ProductSaveError);
  }
  assert.equal(calls, 0);
});

test('atomic creation failures preserve the draft and publication errors', async () => {
  const draft = { ...emptyProductDraft(), slug: 'pixel-one', nameAr: 'منتج', categoryId, brandId, priceUsd: '1.00', variantsEnabled: true, isActive: false, axisName: 'Size', variants: [{ key: 'local', value: 'Large', priceUsd: '2.00', stockStatus: 'IN_STOCK' as const, imageId: '', isActive: true }] };
  const failure = Object.assign(new Error('Conflict'), { code: 'VARIANT_PUBLIC_RELEASE_REQUIRED', status: 409, requestId: 'req' });
  await assert.rejects(saveProductDraft(undefined, draft, async () => { throw failure; }, undefined, async () => true, async () => true), (error: unknown) => error instanceof ProductSaveError && error.draft === draft && !error.created && error.message.includes('must stay hidden') && error.message.includes('req'));
});

test('existing hidden product still saves variant changes with a versioned PATCH', async () => {
  const draft = { ...draftFromProduct(product), variantsEnabled: true, axisName: 'Size',
    variants: [{ key: 'new', value: 'Large', priceUsd: '2.00', stockStatus: 'ON_REQUEST' as const, imageId: '', isActive: true }] };
  const mutations: Array<{ method: string; payload: unknown }> = [];
  await saveProductDraft(product, draft, async (method, payload) => {
    mutations.push({ method, payload });
    return { ...product, variants: { ...product.variants!, enabled: true, axisName: 'Size' } };
  }, undefined, undefined, async () => true);
  assert.deepEqual(mutations, [{ method: 'PATCH', payload: { id, expectedUpdatedAt: updatedAt, variantConfiguration: {
    enabled: true, axisName: 'Size', variants: [{ value: 'Large', priceUsdCents: 200, stockStatus: 'ON_REQUEST', sortOrder: 0, isActive: true }],
  } } }]);
});

test('simple creation rejects update-only choices before any write', async () => {
  const draft = { ...emptyProductDraft(), nameAr: 'منتج', categoryId, brandId, priceUsd: '9.99' };
  for (const choice of [{isActive:false},{condition:'USED' as const},{stockStatus:'ON_REQUEST' as const}]) {
    let writes = 0;
    await assert.rejects(saveProductDraft(undefined, {...draft,...choice}, async () => { writes++; return product; },
      undefined, undefined, async () => true), /after creation/);
    assert.equal(writes, 0);
  }
});

test('product metadata updates preserve omitted variants and use versioned documented fields', () => {
  const configured = { ...product, useCaseTags: [], laptopSpecs: null };
  const draft = draftFromProduct(configured);
  draft.priceUsd = '99.99';
  draft.useCaseTagIds = ['550e8400-e29b-41d4-a716-446655440050'];
  draft.laptopSpecs = { processor: 'CPU', memory: null, storage: null, display: null };
  draft.merchandising = { ...draft.merchandising!, isFeatured: true, sortOrder: '4' };
  assert.deepEqual(buildPatchPayload(configured, draft), { id, expectedUpdatedAt: updatedAt, priceUsdCents: 9999, useCaseTagIds: ['550e8400-e29b-41d4-a716-446655440050'], isFeatured: true, laptopSpecs: { processor: 'CPU' } });
  const base = draftFromProduct(configured); base.laptopSpecs = { processor: null, memory: null, storage: null, display: null };
  assert.throws(() => buildPatchPayload(configured, base), /at least one/);
});

test('suitable uses preserve legacy relationships on unrelated edits and require explicit resolution for a new category', async context => {
  const gaming = '550e8400-e29b-41d4-a716-446655440050';
  const office = '550e8400-e29b-41d4-a716-446655440051';
  const accessory = '550e8400-e29b-41d4-a716-446655440052';
  const accessoryRoot = '550e8400-e29b-41d4-a716-446655440053';
  const configured = { ...product, useCaseTags: [gaming, office].map(id => ({id, slug:'use', name:{ar:'استخدام',en:'Use'}})) };
  const original = draftFromProduct(configured);
  const writes: unknown[] = [];
  let reads = 0;
  context.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL) => {
    assert.equal(new URL(String(url)).pathname, '/api/admin/taxonomy/use-case-tags');
    reads++;
    return Response.json({ data: { kind:'use-case-tags', pagination:{page:1,limit:5,total:2,totalPages:1},
      items:[gaming,office].map(id => ({id,slug:'use',nameAr:'استخدام',nameEn:'Use',categoryIds:id === gaming ? [accessory] : [accessoryRoot],
        isActive:true,sortOrder:0,createdAt:updatedAt,updatedAt,_count:{products:1,categories:1}})) } });
  });
  const save = (draft: typeof original) => saveProductDraft(configured, draft, async (method,payload) => {
    assert.equal(method,'PATCH'); writes.push(payload); return configured;
  },undefined,undefined,async () => true);
  await save({...original,nameAr:'تعديل'});
  assert.deepEqual(writes,[{id,expectedUpdatedAt:updatedAt,nameAr:'تعديل'}]);
  assert.equal(reads,0);
  assert.equal(buildPatchPayload(configured,{...original,useCaseTagIds:[office,gaming]}),null);
  const changed = {...original,categoryId:accessory};
  await assert.rejects(save(changed), (error: unknown) => error instanceof ProductSaveError &&
    error.draft === changed && error.message.includes('unavailable for this category'));
  assert.deepEqual(changed.useCaseTagIds,[gaming,office]);
  assert.equal(writes.length,1);
  await save({...changed,useCaseTagIds:[gaming]});
  assert.deepEqual(writes.at(-1),{id,expectedUpdatedAt:updatedAt,categoryId:accessory,useCaseTagIds:[gaming]});
  await save({...original,useCaseTagIds:[]});
  assert.deepEqual(writes.at(-1),{id,expectedUpdatedAt:updatedAt,useCaseTagIds:[]});
});

test('missing create support and a failed taxonomy read preserve drafts and send zero product mutations', async context => {
  const useId = '550e8400-e29b-41d4-a716-446655440051';
  const draft = {...emptyProductDraft(),categoryId,brandId,nameAr:'حاسوب',priceUsd:'2.00',useCaseTagIds:[useId]};
  const configured = {...product,useCaseTags:[]};
  const edit = {...draftFromProduct(configured),useCaseTagIds:[useId]};
  let mutations = 0;
  context.mock.method(globalThis,'fetch',async () => Response.json({error:{code:'FORBIDDEN',message:'Denied'}},{status:403}));
  for (const initial of [draft,{...draft,variantsEnabled:true},edit]) {
    await assert.rejects(saveProductDraft(initial === edit ? configured : undefined, initial,async () => {mutations++; return product;},
      undefined,async () => true,async () => true), (error: unknown) => error instanceof ProductSaveError && error.draft === initial);
  }
  assert.equal(mutations,0);
});

test('cover follows configured requestable order, including ties, and preserves manual order on fallback', () => {
  const images = [categoryId,brandId,id].map((id,sortOrder) => ({id,sortOrder,url:'https://example.com/'+id,alt:{ar:null,en:null}}));
  const option = (id:string, imageId:string|null, sortOrder:number, stockStatus:AdminProduct['stockStatus'], isActive=true) =>
    ({id,imageId,sortOrder,stockStatus,isActive,value:id,priceUsdCents:200,imageUrl:null});
  const stored = {...product,images,variants:{enabled:true,axisName:'Size',representative:null,
    items:[option(id,id,0,'OUT_OF_STOCK'),option(brandId,null,2,'IN_STOCK'),option(categoryId,brandId,2,'ON_REQUEST')]}};
  const draft = draftFromProduct(stored);
  assert.equal(defaultImageOption(draft)?.id,categoryId);
  const ordered = productGalleryOrder(draft)!;
  assert.deepEqual(ordered.map(row=>row.id),[brandId,categoryId,id]);
  assert.deepEqual(buildPatchPayload(stored,draft),{id,expectedUpdatedAt:updatedAt,galleryConfiguration:{
    items:[brandId,categoryId,id].map(id=>({id,altAr:null,altEn:null}))}});
  const manual = changeProductGallery(draft,ordered.map(row=>({...row,altEn:'Detail'}))).gallery!;
  assert.deepEqual(manual.map(row=>row.id),ordered.map(row=>row.id));
  for (const variants of [
    draft.variants.map(row=>({...row,isActive:row.id !== categoryId})),
    draft.variants.map(row=>({...row,stockStatus:'OUT_OF_STOCK' as const})),
    draft.variants.map(row=>({...row,imageId:''})),
    [draft.variants[2], ...draft.variants.slice(0,2)],
  ]) assert.deepEqual(productGalleryOrder({...draft,gallery:manual,variants}),manual);
  assert.deepEqual(productGalleryOrder({...draft,variantsEnabled:false}),draft.gallery);
});

test('promoting an image updates only the requestable default; fallback tracks manual order without acquiring an ID', () => {
  const images = [categoryId,brandId,id].map((id,sortOrder) => ({id,sortOrder,url:'https://example.com/'+id,alt:{ar:null,en:null}}));
  const options = [categoryId,brandId].map((key,sortOrder) => ({id:key,value:key,priceUsdCents:225+sortOrder,
    stockStatus:'ON_REQUEST' as const,isActive:true,sortOrder,imageUrl:null,imageId:id}));
  const stored = {...product,images,variants:{enabled:true,axisName:'Color',items:options,representative:null}};
  const initial = draftFromProduct(stored);
  const chosen = selectOptionImage(initial,categoryId,brandId);
  assert.deepEqual(chosen.gallery!.map(row=>row.id),[brandId,id,categoryId]);
  const manual = changeProductGallery(chosen,[chosen.gallery![2],...chosen.gallery!.slice(0,2)]);
  assert.equal(manual.variants[0].imageId,categoryId);
  assert.equal(manual.variants[1],initial.variants[1]);
  const patch = buildPatchPayload(stored,manual)!;
  assert.deepEqual(patch.variantConfiguration?.variants.map(option=>[option.id,option.imageId]),[[categoryId,categoryId],[brandId,id]]);
  assert.deepEqual(manual.gallery?.map(row=>row.id),[categoryId,brandId,id]);
  assert.equal(patch.galleryConfiguration,undefined); // The manual order matches the stored order again.
  const fallback = selectOptionImage(manual,categoryId,'');
  const reordered = changeProductGallery(fallback,[...fallback.gallery!].reverse());
  assert.equal(reordered.variants[0].imageId,'');
  assert.equal(productGalleryOrder(reordered)?.[0].id,id);
});

test('new READY gallery rows keep their local identity; unsupported assignments retain the draft before any product write', async () => {
  const option = {id,value:'A',priceUsdCents:100,stockStatus:'IN_STOCK' as const,isActive:true,sortOrder:0,imageUrl:null,imageId:null};
  const stored = {...product,variants:{enabled:true,axisName:'Color',items:[option],representative:null}};
  const row = {key:'draft-local',mediaId:brandId,altAr:'واجهة',altEn:'Front'};
  const initial = changeProductGallery(draftFromProduct(stored),[row]);
  const selected = selectOptionImage(initial,id,row.key);
  assert.equal(selected.variants[0].imageId,'');
  assert.equal(selected.variants[0].draftImageKey,row.key);
  assert.equal(changeProductGallery(selected,[]),selected);
  assert.equal(selectOptionImage(selected,id,row.mediaId),selected);
  let writes=0;
  await assert.rejects(saveProductDraft(stored,selected,async()=>{writes++;return stored;}),
    (error:unknown)=>error instanceof ProductSaveError && error.draft===selected && /same save/.test(error.message));
  assert.equal(writes,0);
  assert.deepEqual(buildPatchPayload(stored,selectOptionImage(selected,id,'')),{id,expectedUpdatedAt:updatedAt,
    galleryConfiguration:{items:[{mediaId:brandId,altAr:'واجهة',altEn:'Front'}]}});
});

test('one PATCH mixes new READY media and owned option images with field changes and ordered alt text', async () => {
  const image = {id:brandId,url:'https://example.com/owned',sortOrder:0,alt:{ar:'أمام',en:'Front'}};
  const option = {id,value:'A',priceUsdCents:100,stockStatus:'ON_REQUEST' as const,isActive:true,sortOrder:0,imageUrl:null,imageId:null};
  const stored = {...product,images:[image],variants:{enabled:true,axisName:'Color',items:[option],representative:null}};
  const selected = selectOptionImage(draftFromProduct(stored),option.id,image.id);
  const newRow = {mediaId:categoryId,key:'local',altAr:'تفصيل',altEn:'Detail'};
  const draft = {...changeProductGallery(selected,[...selected.gallery!,newRow]),nameAr:'اسم جديد'};
  const writes: string[] = [];
  await saveProductDraft(stored,draft,async(method,body)=>{
    writes.push(method);
    assert.deepEqual(body,{id,expectedUpdatedAt:updatedAt,nameAr:draft.nameAr,
      galleryConfiguration:{items:[{id:brandId,altAr:'أمام',altEn:'Front'},{mediaId:categoryId,altAr:'تفصيل',altEn:'Detail'}]},
      variantConfiguration:{enabled:true,axisName:'Color',variants:[{id,value:'A',priceUsdCents:100,stockStatus:'ON_REQUEST',sortOrder:0,isActive:true,imageId:brandId}]}});
    return stored;
  },undefined,undefined,async()=>true);
  assert.deepEqual(writes,['PATCH']);
});

test('one versioned write persists an option image and cover, reopens unchanged and keeps the draft after conflict', async () => {
  const first = {id:categoryId,sortOrder:0,url:'https://example.com/a',alt:{ar:null,en:'Front'}};
  const second = {...first,id:brandId,sortOrder:1,url:'https://example.com/b',alt:{ar:null,en:'Back'}};
  const option = {id,value:'A',priceUsdCents:1250,stockStatus:'ON_REQUEST' as const,imageId:null,imageUrl:null,isActive:true,sortOrder:0};
  const stored = {...product,images:[first,second],variants:{enabled:true,axisName:'Size',representative:null,items:[option]}};
  const draft = draftFromProduct(stored);
  draft.variants[0].imageId = brandId;
  let calls = 0;
  const saved = await saveProductDraft(stored,draft,async(method,body)=>{
    calls++;
    assert.equal(method,'PATCH');
    assert.deepEqual(body,{id,expectedUpdatedAt:updatedAt,variantConfiguration:{enabled:true,axisName:'Size',variants:[
      {id,value:'A',priceUsdCents:1250,stockStatus:'ON_REQUEST',imageId:brandId,sortOrder:0,isActive:true}]},
      galleryConfiguration:{items:[second,first].map(image=>({id:image.id,altAr:null,altEn:image.alt.en}))}});
    return {...stored,images:[{...second,sortOrder:0},{...first,sortOrder:1}],updatedAt:'2026-12-30T12:00:00Z',
      variants:{...stored.variants,items:[{...option,imageId:brandId}]}};
  },undefined,undefined,async()=>true);
  assert.equal(calls,1);
  const reopened = draftFromProduct(saved);
  assert.equal(productGalleryOrder(reopened)?.[0].id,brandId);
  assert.equal(buildPatchPayload(saved,reopened),null);
  await assert.rejects(saveProductDraft(stored,draft,async()=>{throw new Error('Product conflict');},undefined,undefined,async()=>true),
    (error:unknown)=>error instanceof ProductSaveError && error.draft===draft && productGalleryOrder(error.draft)?.[0].id===brandId);
  reopened.variants[0].imageId='';
  reopened.gallery=reopened.gallery!.filter(image=>image.id!==brandId);
  assert.throws(()=>buildPatchPayload(saved,reopened),/variant still uses/);
});

test('product gallery updates retain IDs and cannot remove images used by variants', () => {
  const imageId = '550e8400-e29b-41d4-a716-446655440060';
  const image = { id: imageId, url: 'https://example.com/image.png', alt: { ar: null, en: 'Image' }, sortOrder: 0 };
  const configured = { ...product, images: [image] };
  const draft = draftFromProduct(configured); draft.gallery = [];
  assert.deepEqual(buildPatchPayload(configured, draft), { id, expectedUpdatedAt: updatedAt, galleryConfiguration: { items: [] } });
  const withVariant = { ...configured, variants: { enabled: true, axisName: 'Size', representative: null, items: [{ id: '550e8400-e29b-41d4-a716-446655440061', value: 'L', priceUsdCents: 100, stockStatus: 'IN_STOCK' as const, imageId, imageUrl: null, sortOrder: 0, isActive: true }] } };
  const variantDraft = draftFromProduct(withVariant); variantDraft.gallery = [];
  assert.throws(() => buildPatchPayload(withVariant, variantDraft), /variant still uses/);
});

test('new product fields fail closed without release verification and save as one versioned patch when verified', async () => {
  const configured = { ...product, useCaseTags: [], laptopSpecs: null };
  const draft = draftFromProduct(configured); draft.priceUsd = '100.00';
  let writes = 0;
  await assert.rejects(saveProductDraft(configured, draft, async () => { writes++; return configured; }), /release could not be verified/);
  assert.equal(writes, 0);
  const payloads: unknown[] = [];
  await saveProductDraft(configured, draft, async (_method, payload) => { payloads.push(payload); return configured; }, undefined, undefined, async () => true);
  assert.deepEqual(payloads, [{ id, expectedUpdatedAt: updatedAt, priceUsdCents: 10000 }]);
});

test('publication is a single versioned PATCH; the API gate and offer conflicts retain the visible draft', async () => {
  const configured = { ...product, variants: { enabled: true, axisName: 'Size', representative: null, items: [
    { id, value: 'L', priceUsdCents: 500, stockStatus: 'IN_STOCK' as const, imageId: null, imageUrl: null, sortOrder: 0, isActive: true },
  ] } };
  const draft = { ...draftFromProduct(configured), isActive: true };
  for (const code of ['VARIANT_PUBLIC_RELEASE_REQUIRED', 'VARIANT_OFFER_CONFLICT']) {
    const writes: unknown[] = [];
    const reason = Object.assign(new Error('Conflict'), { code, status: 409, requestId: 'gate' });
    await assert.rejects(saveProductDraft(configured, draft, async (method, payload) => { writes.push([method, payload]); throw reason; }, undefined, undefined, async () => true),
      (err: unknown) => err instanceof ProductSaveError && err.reason === reason && err.draft === draft && err.message.includes('gate'));
    assert.deepEqual(writes, [['PATCH', { id, expectedUpdatedAt: updatedAt, isActive: true }]]);
  }
});

test('unknown release blocks simple creation, atomic creation and metadata PATCH before mutation', async () => {
  const draft = draftFromProduct(product);
  const variant = { ...draft, variantsEnabled: true, axisName: 'Size', variants: [
    { key: 'new', value: 'L', priceUsd: '2.00', stockStatus: 'IN_STOCK' as const, imageId: '', isActive: true },
  ] };
  let writes = 0;
  for (const [existing, input] of [[undefined, {...draft,isActive:true}], [undefined, variant], [product, { ...draft, nameEn: 'Changed' }]] as const) {
    await assert.rejects(saveProductDraft(existing, input, async () => { writes++; return product; }, undefined, async () => true, async () => false),
      (err: unknown) => err instanceof ProductSaveError && err.draft === input && /release could not be verified/.test(err.message));
  }
  assert.equal(writes, 0);
});

test('variant replacements preserve every stored ID and accept image changes only from this product', () => {
  const imageId = '550e8400-e29b-41d4-a716-446655440062';
  const existing = { ...product, images: [{ id: imageId, url: 'https://example.com/a', alt: { ar: null, en: null }, sortOrder: 0 }],
    isActive: true, variants: { enabled: true, axisName: 'Size', representative: null, items: [
      { id, value: 'L', priceUsdCents: 100, stockStatus: 'IN_STOCK' as const, imageId: null, imageUrl: null, isActive: true, sortOrder: 2 },
      { id: brandId, value: 'S', priceUsdCents: 200, stockStatus: 'ON_REQUEST' as const, imageId: null, imageUrl: null, isActive: true, sortOrder: 0 },
    ] } };
  const draft = draftFromProduct(existing);
  assert.deepEqual(draft.variants.map((v) => v.id), [brandId, id]);
  assert.throws(() => buildPatchPayload(existing, { ...draft, variants: draft.variants.slice(0, 1) }), /existing variant IDs/);
  draft.variants[0].imageId = categoryId;
  assert.throws(() => buildPatchPayload(existing, draft), /product gallery/);
  draft.variants[0].imageId = imageId;
  const patch = buildPatchPayload(existing, draft)!;
  assert.equal(patch.variantConfiguration?.variants[0].imageId, imageId);
  assert.equal('isActive' in patch, false);
  draft.gallery = [];
  assert.throws(() => buildPatchPayload(existing, draft), /still uses an image/);
});

test('a stored legacy SKU and empty stored description survive unrelated edits', () => {
  const legacy = { ...product, sku: 'LEGACY / 42', description: { ar: '', en: '' } };
  const draft = draftFromProduct(legacy);
  assert.deepEqual(buildPatchPayload(legacy, { ...draft, isActive: true }), { id, expectedUpdatedAt: updatedAt, isActive: true });
  assert.equal('sku' in buildCreatePayload(draft), false);
});

test('simple create accepts the server defaults, SKU and translations with exactly one POST', async () => {
  const draft = { ...emptyProductDraft(), slug: 'pixel-one', nameAr: 'منتج', priceUsd: '5.00', categoryId, brandId, isActive: true };
  const stored = { ...product, isActive: false, sku: 'SERVER / 42', name: { ar: 'منتج', en: 'Stored name' } };
  const calls: unknown[] = [];
  const saved = await saveProductDraft(undefined, draft, async (method, payload) => { calls.push([method, payload]); return stored; },
    undefined, undefined, async () => true);
  assert.deepEqual(calls, [
    ['POST', { slug: 'pixel-one', nameAr: 'منتج', priceUsdCents: 500, categoryId, brandId }],
  ]);
  assert.equal(saved, stored);
});

test('changing product gallery alt text retains stored image order and association IDs', () => {
  const first = { id: categoryId, url: 'https://example.com/first', alt: { ar: null, en: null }, sortOrder: 1 };
  const second = { ...first, id: brandId, sortOrder: 2 };
  const stored = { ...product, images: [second, first] };
  const draft = draftFromProduct(stored);
  assert.equal(buildPatchPayload(stored, draft), null);
  draft.gallery![0].altEn = 'New alt';
  assert.deepEqual(buildPatchPayload(stored, draft), { id, expectedUpdatedAt: updatedAt, galleryConfiguration: { items: [
    { id: first.id, altAr: null, altEn: 'New alt' }, { id: second.id, altAr: null, altEn: null },
  ] } });
});
