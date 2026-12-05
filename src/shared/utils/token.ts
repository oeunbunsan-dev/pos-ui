

const TOKEN_KEY = {
      ACCESS_TOKEN: 'access_token',
      REFRESH_TOKEN: 'refresh_token',
};

const tokenStorage = {
      async getAccessToken(){
            try {
                  return localStorage.getItem(TOKEN_KEY.ACCESS_TOKEN);
            } catch (error) {
                  console.error('Error getting access token:', error);
                  return null;
            }
      },

      async setAccessToken(token: string) {
            try {
                  localStorage.setItem(TOKEN_KEY.ACCESS_TOKEN, token);
            } catch (error) {
                  console.error('Error setting access token:', error);
            }
      },

      async removeAccessToken(){
            try {
                  localStorage.removeItem(TOKEN_KEY.ACCESS_TOKEN);
            } catch (error) {
                  console.error('Error removing access token:', error);
            }
      },

      async getRefreshToken() {
            try {
                  return localStorage.getItem(TOKEN_KEY.REFRESH_TOKEN);
            } catch (error) {
                  console.error('Error getting refresh token:', error);
                  return null;
            }
      },

      async setRefreshToken(token: string) {
            try {
                  localStorage.setItem(TOKEN_KEY.REFRESH_TOKEN, token);
            } catch (error) {
                  console.error('Error setting refresh token:', error);
            }
      },

      async removeRefreshToken() {
            try {
                  localStorage.removeItem(TOKEN_KEY.REFRESH_TOKEN);

            } catch (error) {
                  console.error('Error removing refresh token:', error);
            }
      },

      async clear() {
            try {
                  localStorage.removeItem(TOKEN_KEY.ACCESS_TOKEN);
                  localStorage.removeItem(TOKEN_KEY.REFRESH_TOKEN);

            } catch (error) {
                  console.error('Error clearing tokens:', error);
            }
      }
};

export default tokenStorage;