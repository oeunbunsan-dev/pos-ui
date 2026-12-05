"use client"
import React, { useEffect } from 'react'
import { authService } from '@/src/shared/apis/services/auth.service';
import LoginView from '../../auth/views/login-view';

function HomeView() {

      useEffect(() => {
            handleTestLogin();
      });

      const handleTestLogin = async () => {
            const credentials = {
                  "email": "admin@pos.local",
                  "password": "Admin123!"
            };
            try {
                  const result = await authService.login(credentials);
                  console.log(result)
            } catch (error) {
                  console.error('Error during test login:', error);
            }
      }
      return (
            <>
             <LoginView />
            </>
      )
}

export default HomeView