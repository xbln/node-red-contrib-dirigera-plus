# Changelog

## Unreleased

### Added
- Power and energy readings of the IKEA GRILLPLATS plug: reading the plug adds
  `msg.payload.energy`, `msg.energyAvailable`, `msg.energySensorId` and
  `msg.availableReadings`. The node status shows power and total energy.

### Changed
- An `electricalSensor` that belongs to an outlet is no longer listed as a
  separate device in the dropdown.
- Messages arriving while Node-RED starts wait for the login to the hub.
- Reading a specific device always fetches fresh data from the hub.
- Device names in the dropdown start with `deviceType` (fallback: `type`).
- More specific error messages for a missing config node or hub connection.

## 1.0.0
First release of `node-red-contrib-dirigera-plus`, forked from
`node-red-contrib-dirigera` 1.3.0 by zinen.

### Added
- New `dirigera events` node emitting live hub events over the websocket
  interface (`wss://<hub>:8443/v1`).
- One shared websocket per hub config node, reused by all event nodes.
- Automatic reconnect with exponential backoff (1 s → max 60 s).
- Optional filters: event type, specific device, device type.
- Connection status shown on the event node (connecting / connected /
  disconnected).

### Notes
- All original control functionality (device/room/scene set & get) is retained
  and unchanged.
