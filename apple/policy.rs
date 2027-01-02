//! Navigation policy for the Apple host. The home view never loads remote HTML.
#[repr(i32)]
#[derive(Debug, PartialEq)]
enum Route { Deny, Home, Web, External }

fn route(scheme:i32, home_host:bool, local_view:bool, main_frame:bool, credentials:bool) -> Route {
    if credentials { return Route::Deny; }
    match (scheme,local_view) {
        (1,true) if home_host => Route::Home,
        (2,true) if main_frame => Route::External,
        (2,false) => Route::Web,
        _ => Route::Deny,
    }
}

#[no_mangle]
pub extern "C" fn siam_route(scheme:i32,host:i32,home:i32,main:i32,credentials:i32)->i32 {
    route(scheme,host==1,home==1,main==1,credentials!=0) as i32
}

#[cfg(test)]
mod tests {
 use super::*;
 #[test]
 fn no_crossing(){
    for host in [false,true] {
      for main in [true,false] {
        assert_eq!(route(1,host,false,main,false),Route::Deny);
        assert_eq!(route(2,host,true,main,true),Route::Deny);
        assert_eq!(route(0,host,false,main,false),Route::Deny);
      }
    }
    assert_eq!(route(2,false,true,true,false),Route::External);
    assert_eq!(route(2,false,true,false,false),Route::Deny);
    assert_eq!(route(2,false,false,true,false),Route::Web);
    assert_eq!(route(1,true,true,true,false),Route::Home);
    assert_eq!(route(1,false,true,true,false),Route::Deny);
 }
}
