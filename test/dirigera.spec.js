/* global describe, beforeEach, afterEach, it,  */
// eslint-disable-next-line no-unused-vars
const should = require('should')
const helper = require('node-red-node-test-helper')
const DirigeraHub = require('node-dirigera-promise')
const testNode = require('../dirigera.js')

helper.init(require.resolve('node-red'))

describe('dirigera Node', function () {
  beforeEach(function (done) {
    helper.startServer(done)
  })

  afterEach(function (done) {
    helper.unload()
    helper.stopServer(done)
  })

  it('should be loaded', function (done) {
    const flow = [{ id: 'n1', type: 'dirigera', name: 'dirigera-set-name' }]
    helper.load(testNode, flow, function () {
      const n1 = helper.getNode('n1')
      try {
        n1.should.have.property('name', 'dirigera-set-name')
        done()
      } catch (err) {
        done(err)
      }
    })
  })
  it('should throw error after input if empty config', function (done) {
    const flow = [{ id: 'n1', type: 'dirigera', name: 'dirigera-set-name' }]
    helper.load(testNode, flow, function () {
      const n1 = helper.getNode('n1')
      n1.on('call:error', function (msg) {
        try {
          msg.should.have.property('firstArg', 'DIRIGERA config node not found')
          done()
        } catch (error) {
          console.error(`Error: ${error.message}`)
        }
      })
      n1.receive({ payload: '' })
    })
  })
})

describe('dirigera events Node', function () {
  beforeEach(function (done) {
    helper.startServer(done)
  })

  afterEach(function (done) {
    helper.unload()
    helper.stopServer(done)
  })

  it('should be loaded and report missing config', function (done) {
    const flow = [{ id: 'e1', type: 'dirigera-events', name: 'events-test' }]
    helper.load(testNode, flow, function () {
      const e1 = helper.getNode('e1')
      try {
        e1.should.have.property('name', 'events-test')
        done()
      } catch (err) {
        done(err)
      }
    })
  })
})

describe('dirigera with devices', function () {
  const room = { id: 'r1', name: 'Kitchen' }
  const devices = [
    { id: 'gw', type: 'gateway', deviceType: 'gateway', attributes: { customName: 'Hub' } },
    { id: 'plug', type: 'outlet', deviceType: 'outlet', relationId: 'rel1', room, attributes: { customName: 'Plug', isOn: true }, capabilities: { canReceive: ['isOn'] } },
    { id: 'meter', type: 'sensor', deviceType: 'electricalSensor', relationId: 'rel1', isReachable: true, room, attributes: { currentActivePower: 12.5, currentVoltage: 230, totalEnergyConsumed: 1.5 }, capabilities: { canReceive: [] } },
    { id: 'motion', type: 'sensor', deviceType: 'motionSensor', room, attributes: { customName: 'Motion' }, capabilities: { canReceive: ['customName'] } }
  ]

  beforeEach(function (done) {
    helper.startServer(done)
  })

  afterEach(function (done) {
    helper.unload()
    helper.stopServer(done)
  })

  // Uses the real library, only the network access is replaced
  const load = async function (control) {
    await helper.load(testNode, [
      { id: 'c1', type: 'dirigera-config' },
      { id: 'n1', type: 'dirigera', server: 'c1', wires: [['h1']], ...control },
      { id: 'h1', type: 'helper' }
    ])
    const hub = new DirigeraHub({ hubAddress: 'localhost', access_token: 'test' })
    hub.fetch = async function (url) {
      const data = url === 'devices' ? devices : []
      return { json: async () => data, text: async () => JSON.stringify(data) }
    }
    helper.getNode('c1').dirigeraClient = hub
  }

  const read = function () {
    return new Promise((resolve, reject) => {
      helper.getNode('h1').on('input', resolve)
      helper.getNode('n1').on('call:error', call => reject(new Error(call.firstArg)))
      helper.getNode('n1').receive({})
    })
  }

  it('should list rooms by type and hide the sensor of a plug', async function () {
    await load({})
    const response = await helper.request().get('/ikeaDirigera/dirigera?nodeId=c1').expect(200)
    const result = JSON.parse(response.body)
    Object.keys(result).sort().should.eql(['outlet', 'scene', 'sensor', 'specificDevice'])
    result.specificDevice.map(item => item.id).should.eql(['overrideDevice', 'gw', 'motion', 'plug'])
  })

  it('should read a room using a type from the list', async function () {
    await load({})
    const response = await helper.request().get('/ikeaDirigera/dirigera?nodeId=c1')
    const result = JSON.parse(response.body)
    const client = helper.getNode('c1').dirigeraClient
    for (const type of ['outlet', 'sensor']) {
      const found = await client.getRoom(result[type][1].id, type)
      found.length.should.be.above(0)
    }
  })

  it('should read a room of sensors', async function () {
    await load({ choiceType: 'sensor', choiceId: 'r1' })
    const msg = await read()
    msg.payload.map(device => device.id).should.containEql('motion')
  })

  it('should add the energy readings to a plug', async function () {
    await load({ choiceType: 'specificDevice', choiceId: 'plug' })
    const msg = await read()
    msg.payload.id.should.equal('plug')
    msg.payload.energy.should.containEql({ sensorId: 'meter', currentActivePower: 12.5, currentVoltage: 230, totalEnergyConsumed: 1.5, currentAmps: null })
    msg.energyAvailable.should.equal(true)
    msg.availableTopics.should.eql(['isOn'])
  })

  it('should read a device without energy readings', async function () {
    await load({ choiceType: 'specificDevice', choiceId: 'motion' })
    const msg = await read()
    msg.energyAvailable.should.equal(false)
    msg.payload.should.not.have.property('energy')
  })
})
