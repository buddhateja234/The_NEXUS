package com.gamehub.dto;

import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class GroupMemberDTO {
    private String userId;
    private String username;
    private String avatarUrl;
    private Integer highScore;
    private Integer gamesPlayed;
    private Boolean isAdmin;
}
