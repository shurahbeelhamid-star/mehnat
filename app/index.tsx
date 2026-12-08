import { Redirect } from 'expo-router';
import React from 'react';
import { useApp } from '../lib/store';

export default function Index() {
  const { data } = useApp();
  return <Redirect href={data.settings.onboarded ? '/today' : '/welcome'} />;
}
