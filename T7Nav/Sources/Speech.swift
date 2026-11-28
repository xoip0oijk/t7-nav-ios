import Foundation
import AVFoundation

/// Sprachansagen mit Priorität (3 = Abbiegen/rote Warnung, 2 = Gefahr, 1 = Hinweis, 0 = Info).
/// Musik/Podcast werden währenddessen leiser gestellt und danach wieder lauter.
final class SpeechService: NSObject, AVSpeechSynthesizerDelegate {
    private let synth = AVSpeechSynthesizer()
    private var speakingPrio = 0
    private let voice = AVSpeechSynthesisVoice(language: "de-DE")

    override init() {
        super.init()
        synth.delegate = self
    }

    func speak(_ text: String, prio: Int) {
        guard !text.isEmpty else { return }
        DispatchQueue.main.async {
            if self.synth.isSpeaking {
                if prio == 0 { return }
                if prio > self.speakingPrio { self.synth.stopSpeaking(at: .immediate) }
            }
            let s = AVAudioSession.sharedInstance()
            try? s.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
            try? s.setActive(true)
            let u = AVSpeechUtterance(string: text)
            u.voice = self.voice
            u.rate = AVSpeechUtteranceDefaultSpeechRate * 1.05
            self.speakingPrio = prio
            self.synth.speak(u)
        }
    }

    func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        speakingPrio = 0
        if !s.isSpeaking { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }
}
