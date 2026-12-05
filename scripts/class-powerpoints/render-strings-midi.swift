import Foundation
import AVFoundation
import AudioToolbox

let source = URL(fileURLWithPath: CommandLine.arguments[1])
let destination = URL(fileURLWithPath: CommandLine.arguments[2])
let bank = URL(fileURLWithPath: "/System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls")
let engine = AVAudioEngine()
let sampler = AVAudioUnitSampler()
engine.attach(sampler)
engine.connect(sampler, to: engine.mainMixerNode, format: nil)
let program = CommandLine.arguments.count > 3 ? UInt8(CommandLine.arguments[3])! : 48
try sampler.loadSoundBankInstrument(at: bank, program: program,
    bankMSB: UInt8(kAUSampler_DefaultMelodicBankMSB), bankLSB: UInt8(kAUSampler_DefaultBankLSB))
let sequence = AVAudioSequencer(audioEngine: engine)
try sequence.load(from: source)
for track in sequence.tracks { track.destinationAudioUnit = sampler }
let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: 4096)
try engine.start()
sequence.prepareToPlay()
try sequence.start()
let file = try AVAudioFile(forWriting: destination, settings: format.settings)
let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 4096)!
let end = AVAudioFramePosition((sequence.tracks.map { $0.lengthInSeconds }.max()! + 0.5) * format.sampleRate)
while engine.manualRenderingSampleTime < end {
    let frames = min(buffer.frameCapacity, AVAudioFrameCount(end - engine.manualRenderingSampleTime))
    let result = try engine.renderOffline(frames, to: buffer)
    if result == .success { try file.write(from: buffer) }
    if result == .error { throw NSError(domain: "MIDI render", code: 1) }
}
sequence.stop()
