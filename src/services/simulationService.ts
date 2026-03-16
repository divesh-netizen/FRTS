import db from '../config/firebase';
import { collection, doc, setDoc, deleteDoc, getDocs } from 'firebase/firestore';

const PERSON_PROFILES = [
  { name: 'Alice Johnson', speed: 2, pattern: 'circular', color: '#3b82f6' },
  { name: 'Bob Smith', speed: 1.5, pattern: 'linear', color: '#ef4444' },
  { name: 'Carol Davis', speed: 2.5, pattern: 'random', color: '#10b981' },
  { name: 'David Wilson', speed: 1.8, pattern: 'zigzag', color: '#f59e0b' },
  { name: 'Emma Brown', speed: 2.2, pattern: 'circular', color: '#8b5cf6' },
  { name: 'Frank Miller', speed: 1.3, pattern: 'linear', color: '#06b6d4' },
  { name: 'Grace Lee', speed: 2.8, pattern: 'random', color: '#ec4899' },
  { name: 'Henry Taylor', speed: 1.6, pattern: 'zigzag', color: '#84cc16' },
  { name: 'Ivy Chen', speed: 2.1, pattern: 'circular', color: '#f97316' },
  { name: 'Jack Anderson', speed: 1.9, pattern: 'linear', color: '#6366f1' }
];

const FLOOR_BOUNDS = {
  minX: 50,
  maxX: 750,
  minY: 50,
  maxY: 550
};

class PersonSimulator {
  constructor(profile, startX, startY) {
    this.id = `sim_${profile.name.toLowerCase().replace(' ', '_')}`;
    this.name = profile.name;
    this.speed = profile.speed;
    this.pattern = profile.pattern;
    this.color = profile.color;
    
    this.x = startX;
    this.y = startY;
    this.targetX = startX;
    this.targetY = startY;
    
    this.angle = Math.random() * Math.PI * 2;
    this.centerX = startX;
    this.centerY = startY;
    this.radius = 50 + Math.random() * 100;
    
    this.direction = Math.random() * Math.PI * 2;
    this.zigzagCounter = 0;
    
    this.lastUpdate = Date.now();
  }

  update() {
    const now = Date.now();
    const deltaTime = (now - this.lastUpdate) / 1000;
    this.lastUpdate = now;

    switch (this.pattern) {
      case 'circular':
        this.updateCircular(deltaTime);
        break;
      case 'linear':
        this.updateLinear(deltaTime);
        break;
      case 'zigzag':
        this.updateZigzag(deltaTime);
        break;
      case 'random':
        this.updateRandom(deltaTime);
        break;
    }

    this.x = Math.max(FLOOR_BOUNDS.minX, Math.min(FLOOR_BOUNDS.maxX, this.x));
    this.y = Math.max(FLOOR_BOUNDS.minY, Math.min(FLOOR_BOUNDS.maxY, this.y));
  }

  updateCircular(deltaTime) {
    this.angle += (this.speed * deltaTime) / this.radius;
    this.x = this.centerX + Math.cos(this.angle) * this.radius;
    this.y = this.centerY + Math.sin(this.angle) * this.radius;
    
    if (this.x <= FLOOR_BOUNDS.minX || this.x >= FLOOR_BOUNDS.maxX) {
      this.centerX = FLOOR_BOUNDS.minX + Math.random() * (FLOOR_BOUNDS.maxX - FLOOR_BOUNDS.minX);
    }
    if (this.y <= FLOOR_BOUNDS.minY || this.y >= FLOOR_BOUNDS.maxY) {
      this.centerY = FLOOR_BOUNDS.minY + Math.random() * (FLOOR_BOUNDS.maxY - FLOOR_BOUNDS.minY);
    }
  }

  updateLinear(deltaTime) {
    const moveDistance = this.speed * deltaTime * 10;
    this.x += Math.cos(this.direction) * moveDistance;
    this.y += Math.sin(this.direction) * moveDistance;
    
    if (this.x <= FLOOR_BOUNDS.minX || this.x >= FLOOR_BOUNDS.maxX) {
      this.direction = Math.PI - this.direction;
    }
    if (this.y <= FLOOR_BOUNDS.minY || this.y >= FLOOR_BOUNDS.maxY) {
      this.direction = -this.direction;
    }
  }

  updateZigzag(deltaTime) {
    const moveDistance = this.speed * deltaTime * 10;
    this.zigzagCounter += deltaTime;
    
    if (this.zigzagCounter > 2) {
      this.direction += (Math.random() - 0.5) * Math.PI / 2;
      this.zigzagCounter = 0;
    }
    
    this.x += Math.cos(this.direction) * moveDistance;
    this.y += Math.sin(this.direction) * moveDistance;
    
    if (this.x <= FLOOR_BOUNDS.minX || this.x >= FLOOR_BOUNDS.maxX) {
      this.direction = Math.PI - this.direction;
    }
    if (this.y <= FLOOR_BOUNDS.minY || this.y >= FLOOR_BOUNDS.maxY) {
      this.direction = -this.direction;
    }
  }

  updateRandom(deltaTime) {
    if (Math.random() < 0.1) {
      this.direction = Math.random() * Math.PI * 2;
    }
    
    const moveDistance = this.speed * deltaTime * 8;
    this.x += Math.cos(this.direction) * moveDistance;
    this.y += Math.sin(this.direction) * moveDistance;
    
    if (this.x <= FLOOR_BOUNDS.minX || this.x >= FLOOR_BOUNDS.maxX) {
      this.direction = Math.PI - this.direction;
    }
    if (this.y <= FLOOR_BOUNDS.minY || this.y >= FLOOR_BOUNDS.maxY) {
      this.direction = -this.direction;
    }
  }

  toFirestoreData() {
    return {
      id: this.id,
      name: this.name,
      x: Math.round(this.x),
      y: Math.round(this.y),
      color: this.color,
      pattern: this.pattern,
      speed: this.speed,
      timestamp: new Date().toISOString(),
      isSimulated: true
    };
  }
}

class CrowdSimulation {
  constructor() {
    this.people = [];
    this.isRunning = false;
    this.intervalId = null;
    this.collectionName = 'live_detections';
  }

  async initialize(numberOfPeople = 6) {
    await this.clearSimulationData();
    
    this.people = [];
    for (let i = 0; i < Math.min(numberOfPeople, PERSON_PROFILES.length); i++) {
      const profile = PERSON_PROFILES[i];
      const startX = FLOOR_BOUNDS.minX + Math.random() * (FLOOR_BOUNDS.maxX - FLOOR_BOUNDS.minX);
      const startY = FLOOR_BOUNDS.minY + Math.random() * (FLOOR_BOUNDS.maxY - FLOOR_BOUNDS.minY);
      
      const person = new PersonSimulator(profile, startX, startY);
      this.people.push(person);
    }
  }

  async start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    
    this.intervalId = setInterval(async () => {
      try {
        this.people.forEach(person => person.update());
        await this.updateFirestore();
      } catch (error) {
        console.error('Error updating simulation:', error);
      }
    }, 500);
  }

  async stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    
    await this.clearSimulationData();
  }

  async updateFirestore() {
    const batch = [];
    
    for (const person of this.people) {
      const docRef = doc(db, this.collectionName, person.id);
      batch.push(setDoc(docRef, person.toFirestoreData()));
    }
    
    await Promise.all(batch);
  }

  async clearSimulationData() {
    try {
      const collectionRef = collection(db, this.collectionName);
      const snapshot = await getDocs(collectionRef);
      
      const deletePromises = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.isSimulated) {
          deletePromises.push(deleteDoc(doc.ref));
        }
      });
      
      await Promise.all(deletePromises);
    } catch (error) {
      console.error('Error clearing simulation data:', error);
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      peopleCount: this.people.length,
      people: this.people.map(p => ({
        id: p.id,
        name: p.name,
        x: Math.round(p.x),
        y: Math.round(p.y),
        pattern: p.pattern
      }))
    };
  }
}

export const crowdSimulation = new CrowdSimulation();

export const startSimulation = async (numberOfPeople = 6) => {
  await crowdSimulation.initialize(numberOfPeople);
  await crowdSimulation.start();
  return crowdSimulation.getStatus();
};

export const stopSimulation = async () => {
  await crowdSimulation.stop();
  return crowdSimulation.getStatus();
};

export const getSimulationStatus = () => {
  return crowdSimulation.getStatus();
};