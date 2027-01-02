import UIKit
import WebKit
import UniformTypeIdentifiers

final class Assets: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let root = Bundle.main.resourceURL?.appendingPathComponent("web"),
              let url = task.request.url, url.host == "home", url.user == nil, url.password == nil
        else { task.didFailWithError(URLError(.badURL)); return }
        let path = root.appendingPathComponent(url.path).standardizedFileURL
        guard path.path.hasPrefix(root.standardizedFileURL.path + "/"),
              let data = try? Data(contentsOf: path, options: .mappedIfSafe)
        else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        let type = ["js":"text/javascript", "mjs":"text/javascript", "css":"text/css",
                    "html":"text/html", "wasm":"application/wasm"][path.pathExtension]
            ?? UTType(filenameExtension: path.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        task.didReceive(URLResponse(url: url, mimeType: type, expectedContentLength: data.count, textEncodingName: nil))
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class Shell: UIViewController, WKNavigationDelegate {
    private var panel: WKWebView!
    private let web = WKWebView(frame:.zero,configuration:WKWebViewConfiguration())
    private let toolbar = UIStackView()
    private let titleLabel = UILabel()
    private let qa = ProcessInfo.processInfo.arguments.contains("--shelf-test")

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Assets(), forURLScheme:"siam-ui")
        let polyfill = """
        if (!crypto.randomUUID) crypto.randomUUID = () => {
          const b=crypto.getRandomValues(new Uint8Array(16));
          b[6]=(b[6]&15)|64; b[8]=(b[8]&63)|128;
          return Array.from(b,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('');
        };
        """
        config.userContentController.addUserScript(WKUserScript(source:polyfill,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        panel = WKWebView(frame:.zero,configuration:config)
        panel.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = true
        let safe = view.safeAreaLayoutGuide
        toolbar.alignment = .center
        toolbar.translatesAutoresizingMaskIntoConstraints=false
        for (symbol,label,action) in [("house","Inicio",#selector(home)),("chevron.left","Atrás",#selector(back)),("chevron.right","Adelante",#selector(forward)),("arrow.clockwise","Recargar",#selector(reload))] {
            let b = UIButton(type:.system)
            b.setImage(UIImage(systemName:symbol),for:.normal)
            b.accessibilityLabel=label
            b.addTarget(self,action:action,for:.touchUpInside)
            b.widthAnchor.constraint(equalToConstant:44).isActive=true
            b.heightAnchor.constraint(equalToConstant:44).isActive=true
            toolbar.addArrangedSubview(b)
        }
        titleLabel.font = .preferredFont(forTextStyle:.footnote)
        titleLabel.lineBreakMode = .byTruncatingHead
        titleLabel.textAlignment = .center
        toolbar.insertArrangedSubview(titleLabel,at:3)
        view.addSubview(toolbar)
        NSLayoutConstraint.activate([toolbar.leadingAnchor.constraint(equalTo:safe.leadingAnchor),toolbar.trailingAnchor.constraint(equalTo:safe.trailingAnchor),toolbar.bottomAnchor.constraint(equalTo:safe.bottomAnchor),toolbar.heightAnchor.constraint(equalToConstant:50)])
        for page in [panel!,web] {
            page.navigationDelegate=self
            page.translatesAutoresizingMaskIntoConstraints=false
            view.addSubview(page)
            NSLayoutConstraint.activate([page.leadingAnchor.constraint(equalTo:safe.leadingAnchor),page.trailingAnchor.constraint(equalTo:safe.trailingAnchor),page.topAnchor.constraint(equalTo:safe.topAnchor),page.bottomAnchor.constraint(equalTo:page===web ? toolbar.topAnchor : safe.bottomAnchor)])
        }
        home()
        panel.load(URLRequest(url:URL(string:"siam-ui://home/index.html")!))
    }

    @objc func home() { toolbar.isHidden=true; web.isHidden=true; web.stopLoading(); web.pauseAllMediaPlayback(completionHandler:nil); panel.isHidden=false }
    @objc func back() { if web.canGoBack { web.goBack() } else { home() } }
    @objc func forward() { if web.canGoForward { web.goForward() } }
    @objc func reload() { web.reload() }
    func webView(_ page:WKWebView, decidePolicyFor action:WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy)->Void) {
        guard let u=action.request.url else { decisionHandler(.cancel);return }
        let code:Int32 = u.scheme=="siam-ui" ? 1 : (u.scheme=="https" && u.host != nil ? 2 : 0)
        let route=siam_route(code,u.host=="home" ? 1:0,page===panel ? 1:0,action.targetFrame?.isMainFrame != false ? 1:0,u.user==nil && u.password==nil ? 0:1)
        if route==3 && action.sourceFrame.isMainFrame {
            decisionHandler(.cancel)
            panel.isHidden=true;web.isHidden=false;toolbar.isHidden=false
            titleLabel.text=u.host
            web.load(URLRequest(url:u))
        } else if route==2 && action.targetFrame==nil {
            decisionHandler(.cancel);web.load(action.request)
        } else { decisionHandler(route==1 || route==2 ? .allow : .cancel) }
    }
    func webView(_ page:WKWebView,didCommit navigation:WKNavigation!) {
        if page===web { titleLabel.text=page.url?.host }
    }
    func webView(_ page:WKWebView,didFinish navigation:WKNavigation!) {
        guard qa && page===panel else {return}
        DispatchQueue.main.asyncAfter(deadline:.now()+3) {
            page.evaluateJavaScript("document.querySelector('.activity-summary')?.click()")
            DispatchQueue.main.asyncAfter(deadline:.now()+1) {
                page.evaluateJavaScript("document.querySelectorAll('.mt-panel').length") { val,_ in
                    if (val as? Int) == 3 {
                        let file=FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("island.ok")
                        try? "PASS".write(to:file,atomically:true,encoding:.utf8)
                    }
                }
            }
        }
    }
}
@main
final class SiamApp:UIResponder,UIApplicationDelegate {
    var window:UIWindow?
    func application(_ application:UIApplication,didFinishLaunchingWithOptions options:[UIApplication.LaunchOptionsKey:Any]?=nil)->Bool {
        let w=UIWindow(frame:UIScreen.main.bounds)
        w.rootViewController=Shell()
        w.makeKeyAndVisible()
        window=w
        return true
    }
}
