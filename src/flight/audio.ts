import type { Cue, Mission } from './mission.ts'
import { C, clamp, smooth } from './universe.ts'

type Channel = { gain: GainNode, filter: BiquadFilterNode }

export class Sound {
  muted = false
  volume = .62
  private ctx?: AudioContext
  private bus?: GainNode
  private rumble?: Channel
  private airflow?: Channel
  private reactor?: Channel
  private tones: { oscillator: OscillatorNode, gain: GainNode }[] = []
  private suspended = false
  private noiseBuffer?:AudioBuffer

  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = new AudioContext(), bus = ctx.createGain()
      this.ctx = ctx
      this.bus = bus
      bus.gain.value = this.muted ? 0 : this.volume
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -13
      limiter.knee.value = 8
      bus.connect(limiter).connect(ctx.destination)
      const buffer = this.noiseBuffer = ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate)
      for (let channel=0;channel<2;channel++) {
        const data = buffer.getChannelData(channel)
        for(let i=0;i<data.length;i++) data[i] = Math.random()*2-1
      }
      function noise(cutoff:number,type:BiquadFilterType,quality:number): Channel {
        const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain()
        source.buffer=buffer;source.loop=true;filter.type=type
        filter.frequency.value=cutoff;filter.Q.value=quality;gain.gain.value=0
        source.connect(filter).connect(gain).connect(bus)
        source.start(0, Math.random()*2)
        return {gain,filter}
      }
      this.rumble=noise(100,'lowpass',.8)
      this.airflow=noise(420,'bandpass',.45)
      this.reactor=noise(1120,'bandpass',1.8)
      for(const hz of [43,62,82,123,247]) {
        const oscillator=ctx.createOscillator(),gain=ctx.createGain()
        oscillator.frequency.value=hz;gain.gain.value=0
        oscillator.connect(gain).connect(bus)
        oscillator.start()
        this.tones.push({oscillator,gain})
      }
    }
    if (this.ctx.state==='suspended')void this.ctx.resume()
  }

  update(f:Mission,paused:boolean) {
    if(!this.ctx || !this.bus || !this.rumble || !this.airflow || !this.reactor)return
    if(this.suspended && paused)return
    this.suspended=paused
    const now=this.ctx.currentTime
    const set=(a:AudioParam,v:number,t=.12)=>a.setTargetAtTime(v,now,t)
    set(this.bus.gain,this.muted||paused ? 0 : this.volume,.034)
    const engine = f.thrust, power=f.navigating ? f.charge : 0
    const warp=smooth(.18,6,(f.warp?.speed??0)/C), flow=clamp(f.q/32), bass = engine*(1-.32*smooth(.2,16,f.altitude))
    set(this.rumble.gain.gain,.025+bass*2.65+.55*warp)
    set(this.rumble.filter.frequency,84+engine*142+flow*95)
    set(this.airflow.gain.gain,.012+.24*flow+.084*engine+.075*warp)
    set(this.airflow.filter.frequency,494+flow*1042+warp*621)
    set(this.reactor.gain.gain,.051*engine+.096*power+.027*warp)
    set(this.reactor.filter.frequency,430+1654*engine+902*power+164*Math.sin(now*.94))
    this.tones.forEach(({oscillator,gain},i)=>{
      const drift=1+.002*Math.sin(now*(i+1)*.41)
      const hz=i<2? (i===0?34:46)*(1+engine*.45+flow*.06) : [0,0,82.406,123.471,246.941][i]*(1+.18*power+.14*warp)
      set(oscillator.frequency,hz*drift)
      set(gain.gain,i<2 ? .004+engine*.055+warp*.013 : (.002+power*.014+warp*.008)*(1+.25*Math.sin(now+i)))
    })
  }

  toggle() {
    this.muted=!this.muted
    this.unlock()
    this.suspended=false
    if(this.ctx && this.bus)this.bus.gain.setTargetAtTime(this.muted?0:this.volume,this.ctx.currentTime,.028)
    if(!this.muted)this.cue('switch')
  }

  mechanical(kind:'down'|'up'|'rotary'|'lever') {
    const ctx=this.ctx, bus=this.bus, buffer=this.noiseBuffer
    if(!ctx||!bus||!buffer||this.muted)return
    const [hz,peak,tail]={down:[1530,.34,.052],up:[2440,.18,.033],rotary:[2150,.23,.028],lever:[960,.58,.082]}[kind]
    const impact=(delay:number,freq:number,level:number)=>{
      const t=ctx.currentTime+delay, noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain()
      noise.buffer=buffer;filter.type='bandpass';filter.Q.value=1.2
      filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(freq*.46,t+tail)
      env.gain.setValueAtTime(level,t);env.gain.exponentialRampToValueAtTime(.0001,t+tail)
      noise.connect(filter).connect(env).connect(bus);noise.start(t,Math.random()*3,tail)
    }
    impact(0,hz,peak)
    impact(kind==='lever'?.055:.009,hz*.62,peak*.72)
  }

  cue(type:Cue) {
    const ctx=this.ctx, bus=this.bus
    if(!ctx||!bus||this.muted)return
    function tone(hz:number, duration:number, volume:number, delay=0, end=hz) {
      const t=ctx!.currentTime+delay,o=ctx!.createOscillator(),g=ctx!.createGain()
      o.type=type==='switch'?'triangle':'sine'
      o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+Math.min(.015,duration*.13));g.gain.exponentialRampToValueAtTime(.0001,t+duration)
      o.connect(g).connect(bus!);o.start(t);o.stop(t+duration+.02)
    }
    if(type==='switch')tone(925,.085,.09,0,460)
    else if(type==='tick')tone(840,.18,.105)
    else if(type==='launch'||type==='stage'){tone(117,.72,.34,0,28);tone(52,.92,.21,.08,39)}
    else if(type==='warp'){tone(68,1.42,.27,0,670);tone(366,.9,.13,.25,38)}
    else if(type==='fail'||type==='caution'){tone(540,.34,.14,0,382);tone(520,.3,.12,.27,310)}
    else if(type==='win')[329.63,493.88,659.26,739.99,987.77].forEach((v,i)=>tone(v,2.9,.125,i*.24))
    else {tone(690,.21,.079);tone(type==='arrive'?453:980,.35,.08,.12)}
  }
}
