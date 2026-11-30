import UIKit

// T7 Simple: GPX-Navigation für iPad und iPhone, hochkant und quer.
// Oberfläche: SimpleWeb/index.html (dieselbe Datei wie die Web-Fassung simple.html).
// Nativ: GPS (auch bei gesperrtem Bildschirm während der Navigation), Sprachansagen, Teilen, „Öffnen mit“ für GPX.

@main
final class SimpleAppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    private let controller = SimpleController()

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = controller
        w.makeKeyAndVisible()
        window = w
        if let url = launchOptions?[.url] as? URL { controller.openFile(url) }
        return true
    }

    // GPX aus Dateien, Mail, AirDrop („Öffnen mit T7 Simple“)
    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        controller.openFile(url)
        return true
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        UIApplication.shared.isIdleTimerDisabled = controller.keepAwake
        controller.didBecomeActive()
    }

    func applicationWillResignActive(_ application: UIApplication) {
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        return UIDevice.current.userInterfaceIdiom == .pad ? .all : .allButUpsideDown
    }
}
