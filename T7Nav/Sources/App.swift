import UIKit

// T7 Nav für iPhone/iPad: native Hülle um dieselbe Oberfläche wie die Android-App.
// Nativ: GPS (auch im Hintergrund), Kachel-Speicher, OBD (Bluetooth LE), Sprachansagen,
// Sturzerkennung, Abbiegeansagen bei gesperrtem Bildschirm, Teilen.

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = WebController()
        w.makeKeyAndVisible()
        window = w
        return true
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        UIApplication.shared.isIdleTimerDisabled = true           // Bildschirm bleibt an, solange die App vorne ist
        (window?.rootViewController as? WebController)?.didBecomeActive()
    }

    func applicationWillResignActive(_ application: UIApplication) {
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        (window?.rootViewController as? WebController)?.didEnterBackground()
    }

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        return .landscape
    }
}
