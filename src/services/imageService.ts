import api from '../config/axios';

class ImageService {

  getFloorPlanBlobUrl(preferences) {
    if (!preferences || !preferences.length) return null;

    const pref = preferences.find(
      p => p.name === 'FLOOR_PLAN_AZ_URL'
    );

    return pref?.value || pref?.overridden_value || null;
  }

  async getSignedUrl(blobUrl) {
    const response = await api.post('/api/azure/signed-url/', {
      blob_url: blobUrl
    });

    return response.data?.signed_url;
  }

  preloadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = url;

      img.onload = () => {
        resolve({
          url,
          width: img.naturalWidth,
          height: img.naturalHeight
        });
      };

      img.onerror = reject;
    });
  }

  async loadFloorPlanFromPreferences(preferences) {
    const blobUrl = this.getFloorPlanBlobUrl(preferences);

    if (!blobUrl) {
      throw new Error('FLOOR_PLAN_AZ_URL not found in preferences');
    }

    const signedUrl = await this.getSignedUrl(blobUrl);

    if (!signedUrl) {
      throw new Error('Signed URL not returned from backend');
    }

    return this.preloadImage(signedUrl);
  }
}

export default new ImageService();