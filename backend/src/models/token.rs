use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct MediaToken {
    pub u: String,
    #[serde(default)]
    pub c: String,
}
