export const RPC_EVENT_NAME = '__RPC_CALL_CRX_RPC__'
export const RPC_PING = '__RPC_PING__'
export const RPC_PONG = '__RPC_PONG__'
export const RPC_RESPONSE_EVENT_NAME = '__RPC_RESPONSE_CRX_RPC__'
export const RPC_REQUEST_RELAY_EVENT_NAME = '__RPC_REQUEST_RELAY_CRX_RPC__'

// Presence handshake. Answered by the content script (alive for the page's
// lifetime, independent of the MV3 service worker), so a web page can detect the
// extension without a full background RPC round-trip that fails when the worker
// is asleep or the content script injected late. See ./presence.
export const EXTENSION_PRESENCE_PING_EVENT_NAME = '__CRX_EXT_PRESENCE_PING__'
export const EXTENSION_PRESENCE_READY_EVENT_NAME = '__CRX_EXT_PRESENCE_READY__'

export const SUBSCRIBABLE_OBSERVABLE = '__SUBSCRIBABLE_OBSERVABLE__'
export const UNSUBSCRIBE_OBSERVABLE = '__UNSUBSCRIBE_OBSERVABLE__'
export const OBSERVABLE_EVENT = '__OBSERVABLE_EVENT__'
