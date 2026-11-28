import { httpRouter } from 'convex/server';

import { postNotice } from './home/webhookNotices';

const http = httpRouter();

http.route({ path: '/api/notices', method: 'POST', handler: postNotice });

// Convex reads the router from this file's default export.
export default http;
