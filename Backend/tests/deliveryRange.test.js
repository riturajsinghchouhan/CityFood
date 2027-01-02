/**
 * Orders are allowed only when a delivery commission rule covers the distance, and are offered
 * only to riders of the restaurant's zone. Runs on an IN-MEMORY MongoDB replica set
 * (mongodb-memory-server) with external services off; without that package it is skipped.
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

Object.assign(process.env, {
    NODE_ENV: 'test',
    JWT_ACCESS_SECRET: 'test-access-secret',
    JWT_SECRET: 'test-access-secret',
    JWT_REFRESH_SECRET: 'test-refresh-secret',
    REDIS_ENABLED: 'false',
    BULLMQ_ENABLED: 'false',
    FIREBASE_SERVICE_ACCOUNT: '',
    FIREBASE_SERVICE_ACCOUNT_PATH: '',
    GOOGLE_MAPS_API_KEY: '',
    VITE_GOOGLE_MAPS_API_KEY: ''
});

let mongod = null;
let skipReason = '';
try {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server');
    mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
} catch (err) {
    skipReason = `in-memory MongoDB is not available: ${err.message}`;
}
const opts = { skip: skipReason || false };

const LAT = 22.7;
const LNG = 75.8;
// Degrees of latitude per road km: without Google Maps the app uses straight line x 1.35.
const KM = 1 / (111.195 * 1.35);
const square = (lat, lng, r = 0.1) => [
    { latitude: lat - r, longitude: lng - r },
    { latitude: lat - r, longitude: lng + r },
    { latitude: lat + r, longitude: lng + r },
    { latitude: lat + r, longitude: lng - r }
];
const ctx = {};
let Zone, Order, Rider, orders, pricing, dispatch, range;

const at = (km) => ({ type: 'Point', coordinates: [LNG, LAT + km * KM] });
const items = [{ itemId: 'i1', name: 'Poha', price: 100, quantity: 1 }];
const place = (km) => orders.createOrder(String(ctx.user), {
    restaurantId: String(ctx.restaurant),
    items,
    address: { street: 's', city: 'c', state: 'st', ...(km == null ? {} : { location: at(km) }) },
    pricing: { subtotal: 100, deliveryFee: 30, total: 130 },
    paymentMethod: 'cash'
});

before(async () => {
    if (!mongod) return;
    await mongoose.connect(mongod.getUri(), { dbName: 'delivery_range' });
    assert.match(String(mongoose.connection.host), /127\.0\.0\.1|localhost/);
    const { FoodZone } = await import('../src/modules/food/admin/models/zone.model.js');
    Zone = FoodZone;
    const { FoodFeeSettings } = await import('../src/modules/food/admin/models/feeSettings.model.js');
    const { FoodDeliveryCommissionRule } = await import('../src/modules/food/admin/models/deliveryCommissionRule.model.js');
    const { FoodRestaurant } = await import('../src/modules/food/restaurant/models/restaurant.model.js');
    const { FoodUser } = await import('../src/core/users/user.model.js');
    ({ FoodDeliveryPartner: Rider } = await import('../src/modules/food/delivery/models/deliveryPartner.model.js'));
    ({ FoodOrder: Order } = await import('../src/modules/food/orders/models/order.model.js'));
    orders = await import('../src/modules/food/orders/services/order.service.js');
    pricing = await import('../src/modules/food/orders/services/order-pricing.service.js');
    dispatch = await import('../src/modules/food/orders/services/order-dispatch.service.js');
    range = await import('../src/modules/food/orders/services/deliveryRange.service.js');

    const [home, other] = await FoodZone.create([
        { name: 'Home', coordinates: square(LAT, LNG) },
        { name: 'Other', coordinates: square(LAT + 1, LNG) }
    ]);
    await FoodFeeSettings.create({ deliveryFee: 30, platformFee: 0, packagingFee: 0, gstRate: 0, isActive: true });
    await FoodDeliveryCommissionRule.create({ name: 'base', minDistance: 0, maxDistance: 2, basePayout: 30, commissionPerKm: 0, status: true });
    ctx.user = (await FoodUser.collection.insertOne({ name: 'U', phone: '9300000001' })).insertedId;
    ctx.homeZone = home._id;
    ctx.restaurant = (await FoodRestaurant.collection.insertOne({
        restaurantName: 'R', ownerPhone: '9100000001', status: 'approved', isAcceptingOrders: true, zoneId: home._id,
        location: { type: 'Point', coordinates: [LNG, LAT] }
    })).insertedId;
    const rider = (name, extra) => ({ name, phone: `92${Math.random().toString().slice(2, 10)}`, status: 'approved', availabilityStatus: 'online', ...extra });
    const here = { lastLat: LAT, lastLng: LNG };
    const ids = Object.values((await Rider.collection.insertMany([
        rider('home', { zoneId: home._id, ...here }),
        rider('other zone, standing nearby', { zoneId: other._id, ...here }),
        rider('no zone, inside', here),
        rider('no zone, location unknown', {})
    ])).insertedIds).map(String);
    [ctx.home, ctx.other, ctx.inside] = ids;
});

after(async () => {
    await mongoose.disconnect();
    await mongod?.stop();
    setImmediate(() => process.exit()); // background order jobs keep timers alive
});

test('slabs: gaps and distances past the last slab are not covered', opts, () => {
    const rules = [{ minDistance: 0, maxDistance: 2 }, { minDistance: 3, maxDistance: 5 }];
    assert.deepEqual([0, 2, 2.5, 4, 5.1].map((d) => range.isDistanceCovered(d, rules)), [true, true, false, true, false]);
    assert.equal(range.isDistanceCovered(50, [{ minDistance: 0, maxDistance: null }]), true);
    assert.equal(range.isDistanceCovered(1, []), false);
    assert.equal(range.isDistanceCovered(null, rules), false);
});

test('rule 0-2 km: a 2.5 km order is refused and nothing is saved', opts, async () => {
    await assert.rejects(place(2.5), (e) => e.code === 'DELIVERY_NOT_AVAILABLE' && /2\.50 km/.test(e.message));
    await assert.rejects(place(null), (e) => e.code === 'DELIVERY_NOT_AVAILABLE');
    assert.equal(await Order.countDocuments(), 0);
});

test('rule 0-2 km: a 1.5 km order is placed with the 30 payout', opts, async () => {
    await place(1.5);
    const saved = await Order.findOne().lean();
    assert.equal(saved.riderEarning, 30);
    ctx.order = saved._id;
});

test('the cart is told why the address is out of range', opts, async () => {
    const calc = async (km) => (await pricing.calculateOrderPricing(String(ctx.user), {
        restaurantId: String(ctx.restaurant), items, deliveryAddress: { location: at(km) }
    })).pricing.deliveryUnavailableMessage;
    assert.match(await calc(2.5), /not available/);
    assert.equal(await calc(1.5), null);
});

test('inside the zone but outside its radius: cart and order are both refused', opts, async () => {
    const before = await Order.countDocuments();
    const circle = { latitude: LAT, longitude: LNG, radius: 0.5 };
    await Zone.updateOne({ _id: ctx.homeZone }, { $set: { isRadiusEnabled: true, radiusZones: [circle] } });
    const calc = async (km) => (await pricing.calculateOrderPricing(String(ctx.user), {
        restaurantId: String(ctx.restaurant), items, deliveryAddress: { location: at(km) }
    })).pricing.deliveryUnavailableMessage;
    // 1.5 road km is about 1.1 km straight: past the 0.5 km circle, within the 0-2 km slab.
    await assert.rejects(place(1.5), (e) => e.code === 'DELIVERY_NOT_AVAILABLE' && /service area/.test(e.message));
    assert.match(await calc(1.5), /service area/);
    assert.equal(await calc(0.3), null);
    assert.equal(await Order.countDocuments(), before);
    await Zone.updateOne({ _id: ctx.homeZone }, { $set: { isRadiusEnabled: false, radiusZones: [] } });
});

test('restaurant outside the zone radius: refused and shown closed; without a radius it works as before', opts, async () => {
    const { listApprovedRestaurants, getApprovedRestaurantByIdOrSlug } = await import('../src/modules/food/restaurant/services/restaurant.service.js');
    const { listPublicApprovedFoods } = await import('../src/modules/food/restaurant/services/restaurantFood.service.js');
    const { FoodItem } = await import('../src/modules/food/admin/models/food.model.js');
    await FoodItem.collection.insertOne({ restaurantId: ctx.restaurant, name: 'Poha', price: 100, approvalStatus: 'approved', isAvailable: true });
    const zoneId = String(ctx.homeZone);
    const seen = async () => ({
        list: (await listApprovedRestaurants({ zoneId })).restaurants[0].isAcceptingOrders,
        detail: (await getApprovedRestaurantByIdOrSlug(String(ctx.restaurant))).isAcceptingOrders,
        meals: (await listPublicApprovedFoods({ zoneId, maxPrice: 250 })).foods.length
    });
    const calc = async () => (await pricing.calculateOrderPricing(String(ctx.user), {
        restaurantId: String(ctx.restaurant), items, deliveryAddress: { location: at(1.5) }
    })).pricing.deliveryUnavailableMessage;
    const orderCount = await Order.countDocuments();

    // The circle covers the customer (about 1.1 km north) but not the restaurant.
    const circle = { latitude: LAT + 1.5 * KM, longitude: LNG, radius: 0.5 };
    await Zone.updateOne({ _id: ctx.homeZone }, { $set: { isRadiusEnabled: true, radiusZones: [circle] } });
    await assert.rejects(place(1.5), (e) => e.code === 'DELIVERY_NOT_AVAILABLE' && /restaurant is outside/.test(e.message));
    assert.match(await calc(), /restaurant is outside/);
    assert.deepEqual(await seen(), { list: false, detail: false, meals: 0 });
    assert.equal(await Order.countDocuments(), orderCount);

    // A circle around both: open again.
    await Zone.updateOne({ _id: ctx.homeZone }, { $set: { radiusZones: [{ ...circle, radius: 2 }] } });
    assert.equal(await calc(), null);
    assert.deepEqual(await seen(), { list: true, detail: true, meals: 1 });

    await Zone.updateOne({ _id: ctx.homeZone }, { $set: { isRadiusEnabled: false, radiusZones: [circle] } });
    assert.equal(await calc(), null);
    assert.deepEqual(await seen(), { list: true, detail: true, meals: 1 });
    await Zone.updateOne({ _id: ctx.homeZone }, { $set: { radiusZones: [] } });
});

test('an order is offered only to riders of the restaurant zone', opts, async () => {
    await Order.updateOne({ _id: ctx.order }, { $set: { orderStatus: 'confirmed' } });
    await dispatch.tryAutoAssign(ctx.order);
    const offered = (await Order.findById(ctx.order).lean()).dispatch.offeredTo.map((o) => String(o.partnerId)).sort();
    assert.deepEqual(offered, [ctx.home, ctx.inside].sort());
});

test('no order is offered when only riders of other zones are online', opts, async () => {
    await Rider.updateMany({ _id: { $ne: new mongoose.Types.ObjectId(ctx.other) } }, { $set: { availabilityStatus: 'offline' } });
    await Order.updateOne({ _id: ctx.order }, { $set: { 'dispatch.offeredTo': [] } });
    await dispatch.tryAutoAssign(ctx.order);
    assert.equal((await Order.findById(ctx.order).lean()).dispatch.offeredTo.length, 0);
    await assert.rejects(place(1.5), (e) => e.code === 'NO_RIDERS_AVAILABLE');
});
