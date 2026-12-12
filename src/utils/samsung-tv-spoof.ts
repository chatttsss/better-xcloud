import { UserAgent } from "./user-agent";
import { BxLogger } from "./bx-logger";

/**
 * Experimental: when the "Samsung Smart TV" user agent profile is selected,
 * make every request that carries `x-ms-device-info` look like it comes from
 * a Samsung Tizen TV, instead of only changing the OS name.
 *
 * NOTE: these values are a best guess. They have not been captured from a
 * real Samsung TV yet.
 */
const LOG_TAG = 'SamsungTvSpoof';

const TIZEN_VERSION = '7.0';
const SAMSUNG_MODEL = 'QN65Q80CAFXZA';

export function isSamsungTvSpoofEnabled(): boolean {
    return UserAgent.isSamsungTv();
}

export function generateSamsungTvDeviceInfo(original?: any) {
    const appEnv = original?.appInfo?.env || {};
    const browserVersion = original?.dev?.browser?.browserVersion || '120.0.6099.5';

    return {
        appInfo: {
            env: {
                clientAppId: appEnv.clientAppId || window.location.host,
                clientAppType: appEnv.clientAppType || 'browser',
                clientAppVersion: appEnv.clientAppVersion || '26.1.97',
                clientSdkVersion: appEnv.clientSdkVersion || '10.3.7',
                httpEnvironment: appEnv.httpEnvironment || 'prod',
                sdkInstallId: appEnv.sdkInstallId || '',
            },
        },
        dev: {
            os: { name: 'tizen', ver: TIZEN_VERSION, platform: 'tv' },
            hw: { make: 'Samsung', model: SAMSUNG_MODEL, sdktype: 'web' },
            browser: { browserName: 'samsungbrowser', browserVersion: browserVersion },
            displayInfo: {
                dimensions: { widthInPixels: 3840, heightInPixels: 2160 },
                pixelDensity: { dpiX: 1, dpiY: 1 },
            },
        },
    };
}

function rewriteHeaderValue(value: string | null): string {
    let original: any;
    try {
        original = value ? JSON.parse(value) : undefined;
    } catch (e) {}

    return JSON.stringify(generateSamsungTvDeviceInfo(original));
}

/**
 * Returns a (request, init) pair with `x-ms-device-info` rewritten.
 * Requests without that header are returned untouched.
 */
export function applySamsungTvSpoof(request: RequestInfo | URL, init?: RequestInit): [RequestInfo | URL, RequestInit | undefined] {
    if (!isSamsungTvSpoofEnabled()) {
        return [request, init];
    }

    try {
        // Headers passed in init
        if (init?.headers) {
            const headers = new Headers(init.headers);
            if (headers.has('x-ms-device-info')) {
                headers.set('x-ms-device-info', rewriteHeaderValue(headers.get('x-ms-device-info')));
                BxLogger.info(LOG_TAG, 'Rewrote device info (init)', request);
                return [request, { ...init, headers }];
            }
        }

        // Headers inside a Request object
        if (request instanceof Request && request.headers.has('x-ms-device-info')) {
            const headers = new Headers(request.headers);
            headers.set('x-ms-device-info', rewriteHeaderValue(headers.get('x-ms-device-info')));
            BxLogger.info(LOG_TAG, 'Rewrote device info (request)', request.url);
            return [new Request(request, { headers }), init];
        }
    } catch (e) {
        BxLogger.error(LOG_TAG, e);
    }

    return [request, init];
}
