import { httpRouter } from 'convex/server';

import { postNotice } from './home/webhookNotices';
import { postListItems } from './lists/webhook';

const http = httpRouter();

http.route({ path: '/api/notices', method: 'POST', handler: postNotice });
http.route({ path: '/api/lists/items', method: 'POST', handler: postListItems });

// Convex reads the router from this file's default export.
export default http;
