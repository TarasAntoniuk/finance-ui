import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { ACTIVE_LANGUAGE } from './app/core/i18n/language';

document.documentElement.lang = ACTIVE_LANGUAGE;

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
