import db from '../config/firebase';
import { collection, query, where, orderBy, getDocs, limit, Timestamp } from 'firebase/firestore';

export const fetchTimeWindow = async (
  centerTime,
  windowSizeMinutes = 10,
  storeAreaId = null,
  collectionName = 'live_detections'
) => {
  try {
    const halfWindowSeconds = (windowSizeMinutes / 2) * 60;
    const startTimestamp = Timestamp.fromMillis((centerTime - halfWindowSeconds) * 1000);
    const endTimestamp = Timestamp.fromMillis((centerTime + halfWindowSeconds) * 1000);

    const q = query(
      collection(db, collectionName),
      where('store_area_id', '==', String(storeAreaId)),
      where('timestamp', '>=', startTimestamp),
      where('timestamp', '<=', endTimestamp),
      orderBy('timestamp', 'asc')
    );

    const snapshot = await getDocs(q);

    const detections = [];
    let debugCount = 0;

    snapshot.forEach((doc) => {
      const raw = doc.data();
      const data = raw?.payload ?? raw;

      if (!data) return;

      if (debugCount < 5) {
        console.log('[Firestore Detection]', {
          docId: doc.id,
          store_area_id: data.store_area_id,
          payload: data
        });
        debugCount++;
      }

      if (data.isSimulated) return;

      detections.push({
        docId: doc.id,
        timestamp: data.timestamp,
        map_coords: data.map_coords,
        camera_id: data.camera_id,
        attributes: data.attributes,
        client_id: data.client_id,
        store_area_id: data.store_area_id
      });
    });

    return detections;

  } catch (error) {
    console.error('Error fetching time window:', error);

    throw new Error(
      `Failed to load data: ${error.message || String(error)}`
    );
  }
};


export const getDateTimeRange = async (dateString,storeAreaId,collectionName = 'live_detections') => {
  try {
    const startOfDay = new Date(`${dateString}T00:00:00`);
    const endOfDay = new Date(`${dateString}T23:59:59.999`);

    const startTimestamp = Timestamp.fromDate(startOfDay);
    const endTimestamp = Timestamp.fromDate(endOfDay);

    const collectionRef = collection(db, collectionName);
    const baseFilters = [
      where('store_area_id', '==', String(storeAreaId)),
      where('timestamp', '>=', startTimestamp),
      where('timestamp', '<=', endTimestamp)
    ];

    const firstQuery = query(
      collectionRef,
      ...baseFilters,
      orderBy('timestamp', 'asc'),
      limit(1)
    );

    const lastQuery = query(
      collectionRef,
      ...baseFilters,
      orderBy('timestamp', 'desc'),
      limit(1)
    );

    const [firstSnapshot, lastSnapshot] = await Promise.all([
      getDocs(firstQuery),
      getDocs(lastQuery)
    ]);

    if (firstSnapshot.empty || lastSnapshot.empty) {
      return { firstTime: null, lastTime: null };
    }

    const parseTs = (doc) => {
      const data = doc.data();
      if (!data.timestamp) return null;

      let timestampMs;

      if (typeof data.timestamp.toDate === 'function') {
        timestampMs = data.timestamp.toDate().getTime();
      } else if (data.timestamp.seconds !== undefined) {
        timestampMs =data.timestamp.seconds * 1000 + (data.timestamp.nanoseconds || 0) / 1e6;
      } else {
        timestampMs = new Date(data.timestamp).getTime();
      }

      return Math.floor(timestampMs / 1000);
    };

    return {
      firstTime: parseTs(firstSnapshot.docs[0]),
      lastTime: parseTs(lastSnapshot.docs[0])
    };

  } 
  catch (error) {

    console.error('Error fetching date time range:', error);

    throw new Error(`Failed to get date time range: ${error.message || String(error)}`);

  }
  
};


export const findNextDataTimestamp = async (
  currentTimestamp,
  storeAreaId,
  collectionName = 'live_detections',
  maxTimestamp = null
) => {

  try {
    const collectionRef = collection(db, collectionName);
    const currentTimestampObj = Timestamp.fromMillis(currentTimestamp * 1000);

    let nextQuery;
    if (maxTimestamp) {
      const maxTimestampObj = Timestamp.fromMillis(maxTimestamp * 1000);
      nextQuery = query(
        collectionRef,
        where('store_area_id', '==', String(storeAreaId)),
        where('timestamp', '>', currentTimestampObj),
        where('timestamp', '<=', maxTimestampObj),
        orderBy('timestamp', 'asc'),
        limit(1)
      );
    } else {
      nextQuery = query(
        collectionRef,
        where('store_area_id', '==', String(storeAreaId)),
        where('timestamp', '>', currentTimestampObj),
        orderBy('timestamp', 'asc'),
        limit(1)
      );
    }

    const snapshot = await getDocs(nextQuery);

    if (snapshot.empty) return null;

    const data = snapshot.docs[0].data();

    if (!data.timestamp) return null;

    let timestampMs;
    if (typeof data.timestamp.toDate === 'function') {
      timestampMs = data.timestamp.toDate().getTime();
    } else if (data.timestamp.seconds !== undefined) {
      timestampMs = data.timestamp.seconds * 1000 + (data.timestamp.nanoseconds || 0) / 1e6;
    } else {
      timestampMs = new Date(data.timestamp).getTime();
    }

    return Math.floor(timestampMs / 1000);

  } catch (error) {
    console.error('Error finding next data timestamp:', error);
    throw new Error(`Failed to find next data: ${error.message || String(error)}`);
  }
};


