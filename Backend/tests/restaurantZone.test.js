/** Zone delete guard and admin restaurant edits, against an IN-MEMORY MongoDB (skipped without mongodb-memory-server). */
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';

let mongod = null;
let skipReason = '';
try {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
} catch {
    skipReason = 'mongodb-memory-server is not installed';
}
const opts = { skip: skipReason || false };

let admin;
let FoodZone;
let FoodRestaurant;
let FoodFranchise;

const coordinates = [
    { latitude: 22.7, longitude: 75.8 },
    { latitude: 22.8, longitude: 75.8 },
    { latitude: 22.8, longitude: 75.9 }
];
const circle = { latitude: 22.75, longitude: 75.83, radius: 2 };
const makeRestaurant = (fields) =>
    FoodRestaurant.create({ restaurantName: 'Cafe', ownerName: 'Asha', ownerPhone: '9876543210', ...fields });

before(async () => {
    if (!mongod) return;
    await mongoose.connect(mongod.getUri(), { dbName: 'restaurant_zone_test' });
    assert.match(String(mongoose.connection.host), /127\.0\.0\.1|localhost/);
    admin = await import('../src/modules/food/admin/services/admin.service.js');
    ({ FoodZone } = await import('../src/modules/food/admin/models/zone.model.js'));
    ({ FoodRestaurant } = await import('../src/modules/food/restaurant/models/restaurant.model.js'));
    ({ FoodFranchise } = await import('../src/modules/food/franchise/models/franchise.model.js'));
});

after(async () => {
    if (!mongod) return;
    await mongoose.disconnect();
    await mongod.stop();
});

beforeEach(async () => {
    if (!mongod) return;
    await Promise.all([FoodZone, FoodRestaurant, FoodFranchise].map((m) => m.collection.deleteMany({})));
});

test('removing the radius keeps the restaurants in the zone', opts, async () => {
    const { zone } = await admin.createZone({ name: 'Indore', coordinates, isRadiusEnabled: true, radiusZones: [circle] });
    const restaurant = await makeRestaurant({ zoneId: zone._id });
    const result = await admin.updateZone(zone._id, { isRadiusEnabled: false, radiusZones: [] });
    assert.equal(result.zone.isRadiusEnabled, false);
    const saved = await admin.getRestaurantById(restaurant._id);
    assert.equal(saved.zoneId.name, 'Indore');
});

test('a zone in use cannot be deleted', opts, async () => {
    const { zone } = await admin.createZone({ name: 'Indore', coordinates });
    const restaurant = await makeRestaurant({ zoneId: zone._id });
    await assert.rejects(admin.deleteZone(zone._id), /used by 1 restaurant/);
    await restaurant.deleteOne();

    await FoodFranchise.collection.insertOne({ name: 'FR', zoneId: zone._id, isTerminated: false });
    await assert.rejects(admin.deleteZone(zone._id), /franchise "FR"/);
    await FoodFranchise.collection.deleteMany({});

    assert.ok(await admin.deleteZone(zone._id));
    assert.equal(await FoodZone.countDocuments(), 0);
});

test('a restaurant left on a deleted zone can be edited and moved to a live zone', opts, async () => {
    const goneId = new mongoose.Types.ObjectId();
    const { zone } = await admin.createZone({ name: 'New Indore', coordinates });
    const { _id } = await makeRestaurant({ zoneId: goneId, estimatedDeliveryTime: '25 mins' });

    await admin.updateRestaurantById(_id, {
        estimatedDeliveryTime: '40-45 mins', coverImages: ['a.jpg'], menuPdf: 'm.pdf', upiId: 'x@upi', featuredPrice: ''
    });
    let raw = await FoodRestaurant.findById(_id).lean();
    assert.equal(String(raw.zoneId), String(goneId));
    assert.equal(raw.estimatedDeliveryTimeMinutes, 40);
    assert.deepEqual([raw.coverImages, raw.menuPdf, raw.upiId, raw.featuredPrice], [['a.jpg'], 'm.pdf', 'x@upi', undefined]);

    await assert.rejects(
        admin.updateRestaurantById(_id, { zoneId: String(new mongoose.Types.ObjectId()) }),
        /does not exist/
    );
    const moved = await admin.updateRestaurantById(_id, { zoneId: String(zone._id) });
    assert.equal(moved.zoneId.name, 'New Indore');
});
