import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlace, installSteps } from '../src/install.js';
import { PICTURE_NAMES } from '../src/install-pictures.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const safari = (version) => `${IPHONE} Version/${version} Mobile/15E148 Safari/604.1`;
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const kindOf = (userAgent, more) => findPlace({ userAgent, ...more }).kind;

test('each kind of browser gets the guide that fits it', () => {
  assert.equal(kindOf(safari('27.0')), 'safari');
  assert.equal(kindOf(`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`), 'ios-browser');
  assert.equal(kindOf(`${MAC} Version/26.0 Safari/605.1.15`), 'mac');
  assert.equal(kindOf(`${MAC} Version/26.0 Safari/605.1.15`, { touchPoints: 5 }), 'ipad');
  assert.equal(kindOf(`${MAC} Version/16.4 Safari/605.1.15`), 'computer', 'Add to Dock came with Safari 17');
  assert.equal(kindOf(ANDROID), 'android');
  assert.equal(kindOf(safari('27.0'), { protocol: 'file:' }), 'none');
});

test('a browser inside another app is recognized, with or without a name', () => {
  assert.deepEqual(findPlace({ userAgent: `${IPHONE} Mobile/15E148 Safari Line/15.1.0` }), { kind: 'other-app', system: 'ios', app: 'LINE', isApart: true });
  assert.equal(findPlace({ userAgent: `${IPHONE} Mobile/15E148 Instagram 350.0` }).app, 'Instagram');
  assert.equal(findPlace({ userAgent: `${IPHONE} Mobile/15E148 [FBAN/MessengerForiOS;FBAV/450]` }).app, 'Messenger');
  assert.deepEqual(findPlace({ userAgent: `${IPHONE} Mobile/15E148` }), { kind: 'other-app', system: 'ios', app: '', isApart: true });
  assert.equal(kindOf(ANDROID.replace('; K)', '; K; wv)')), 'other-app');
});

test('the installed app is never offered to be installed, although it looks like a browser inside another app', () => {
  assert.equal(kindOf(`${IPHONE} Mobile/15E148`, { isStandalone: true }), 'installed');
  const apart = (userAgent) => findPlace({ userAgent, isStandalone: true }).isApart;
  assert.deepEqual([safari('27.0'), `${MAC} Version/26.0 Safari/605.1.15`, ANDROID, `${MAC.replace('605.1.15', '537.36')} Chrome/140.0.0.0 Safari/537.36`].map(apart), [true, true, false, false]);
});

test('the steps follow the version of Safari, and every picture exists', () => {
  const first = (userAgent, more) => installSteps(findPlace({ userAgent, ...more }))[0].picture;
  assert.equal(first(safari('27.1')), 'page-menu');
  assert.equal(first(safari('26.0')), 'dots');
  assert.equal(first(safari('18.5')), 'share-below');
  assert.equal(first(`${MAC} Version/26.0 Safari/605.1.15`, { touchPoints: 5 }), 'share-above');
  const all = [['safari', 27], ['safari', 26], ['safari', 18], ['ipad', 27], ['ios-browser', 0], ['android', 0], ['mac', 26]].flatMap(([kind, version]) => installSteps({ kind, version }));
  assert.deepEqual([...new Set(all.map(({ picture }) => picture).filter(Boolean))].sort(), [...PICTURE_NAMES].sort());
});
